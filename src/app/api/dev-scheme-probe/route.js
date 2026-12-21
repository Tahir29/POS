// TEMPORARY read-only diagnostic for the Sales Summary "Schemes" figure — delete after use. Dev server only.
// Reads OrnaVerse with the caller's own session; writes counts / totals / field names (no customer data) to a file.
import { writeFile } from 'node:fs/promises';
import { getSessionFromRequest } from '@/lib/ornaverse/session';
import { getUserStoresCached, postUpstream, toRfc1123 } from '@/lib/reports/serverAccess';

export const maxDuration = 120;
const OUT = 'C:/Users/Admin/AppData/Local/Temp/claude/s/651050959954/scratchpad/scheme-probe.json';

const safe = async (fn) => { try { return await fn(); } catch (e) { return { error: String(e?.message ?? e) }; } };
const ents = (d) => (Array.isArray(d?.Entities) ? d.Entities : []);
const countBy = (rows, key) => rows.reduce((m, r) => { const k = String(r?.[key]); m[k] = (m[k] ?? 0) + 1; return m; }, {});
const shape = (row) => (row ? Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Array.isArray(v) ? `array(${v.length})` : v === null ? null : typeof v === 'object' ? 'object' : typeof v])) : null);

export async function GET(request) {
  if (process.env.NODE_ENV === 'production') return new Response('Not found', { status: 404 });
  const session = await getSessionFromRequest(request);
  if (!session) return Response.json({ error: 'Log in to the POS first' }, { status: 401 });

  const url = new URL(request.url);
  const from = url.searchParams.get('from') ?? '2026-12-01';
  const to = url.searchParams.get('to') ?? '2026-12-21';
  const stores = await getUserStoresCached(session);
  const ids = stores.map((s) => s.company_id);
  const login = session.companyId;
  const others = ids.filter((id) => id !== login).slice(0, 3);
  const dash = (companyIds) => postUpstream(session, 'Services/Reports/POSDashbaord/List', { company_ids: companyIds, from_date: toRfc1123(from), to_date: toRfc1123(to) });

  const out = { env: session.env, loginStore: login, isSuperAdmin: !!session.isSuperAdmin, storeCount: ids.length, range: [from, to] };

  // A. Dashboard "scheme" per store and for all stores at once.
  out.dashboardScheme = {};
  for (const id of [login, ...others]) out.dashboardScheme[id] = await safe(async () => (await dash([id]))?.scheme);
  out.dashboardSchemeAllStores = await safe(async () => (await dash(ids))?.scheme);
  out.dashboardKeys = await safe(async () => Object.keys((await dash([login])) ?? {}));

  // B. Scheme receipts: what one looks like, which stores come back, and whether a store filter is honoured.
  out.receiptsDefault = await safe(async () => {
    const rows = ents(await postUpstream(session, 'Services/POS/SchemeReceipt/List', { Take: 0 }));
    return { count: rows.length, byCompany: countBy(rows, 'company_id'), firstRowShape: shape(rows[0]) };
  });
  for (const [label, body] of [
    ['receiptsCompanyId', { Take: 0, company_id: others[0] }],
    ['receiptsCompanyIds', { Take: 0, company_ids: others }],
    ['receiptsCompanyIdsAll', { Take: 0, company_ids: ids }],
  ]) {
    out[label] = await safe(async () => {
      const rows = ents(await postUpstream(session, 'Services/POS/SchemeReceipt/List', body));
      return { count: rows.length, byCompany: countBy(rows, 'company_id') };
    });
  }

  // C. Enrolments: which stores come back with and without a store filter.
  out.enrollmentsDefault = await safe(async () => {
    const rows = ents(await postUpstream(session, 'Services/POS/SchemeEnrollment/List', { Take: 0 }));
    return { count: rows.length, byCompany: countBy(rows, 'company_id'), firstRowShape: shape(rows[0]) };
  });
  out.enrollmentsCompanyId = await safe(async () => {
    const rows = ents(await postUpstream(session, 'Services/POS/SchemeEnrollment/List', { Take: 0, company_id: others[0] }));
    return { count: rows.length, byCompany: countBy(rows, 'company_id') };
  });

  // B2. What the dashboard's figure is: store 1's receipts dated in the range, summed.
  out.loginReceiptsInRange = await safe(async () => {
    const rows = ents(await postUpstream(session, 'Services/POS/SchemeReceipt/List', { Take: 0 }));
    const inRange = rows.filter((r) => String(r.document_date).slice(0, 10) >= from && String(r.document_date).slice(0, 10) <= to);
    return {
      count: inRange.length,
      sumAmount: inRange.reduce((t, r) => t + (Number(r.amount) || 0), 0),
      byStatus: countBy(inRange, 'document_status'),
      byDocumentId: countBy(rows, 'document_id'),
      sampleDates: rows.slice(0, 3).map((r) => r.document_date),
    };
  });

  // D. Ad-hoc reports with "scheme" in the name (they are not store-scoped): run each, describe the result.
  const reports = await safe(async () => ents(await postUpstream(session, 'Services/Reporting/AdhocReport/List', {
    Take: 200, IncludeColumns: ['Name', 'Description', 'SourceRowTypeName', 'ChartType'],
  })).filter((r) => /scheme/i.test(r.Name ?? '')));
  out.adhoc = [];
  for (const r of Array.isArray(reports) ? reports : []) {
    out.adhoc.push(await safe(async () => {
      const data = await postUpstream(session, 'Services/Reporting/AdhocReport/Run', { AdhocReportId: r.AdhocReportId, FilterOverrides: {} });
      const table = data?.Table ?? {};
      const rows = table.Rows ?? [];
      const cols = (table.ColumnInfos ?? []).map((c) => ({ name: c.Name, title: c.Title, type: c.DataType }));
      const companyCol = cols.find((c) => /compan|store|branch|location/i.test(`${c.name} ${c.title}`))?.name;
      const dateCol = cols.find((c) => /date/i.test(`${c.name} ${c.title}`))?.name;
      const amountCol = cols.find((c) => /amount|value|collect/i.test(`${c.name} ${c.title}`))?.name;
      const piiCol = /name|mobile|phone|email|address|party/i;
      const inRange = dateCol ? rows.filter((x) => String(x[dateCol]).slice(0, 10) >= from && String(x[dateCol]).slice(0, 10) <= to) : [];
      const sumBy = (list) => list.reduce((m, x) => { const k = String(x[companyCol]); m[k] = (m[k] ?? 0) + (Number(x[amountCol]) || 0); return m; }, {});
      return {
        id: r.AdhocReportId, name: r.Name, description: r.Description, source: r.SourceRowTypeName,
        columns: cols, rowCount: rows.length, companyCol, dateCol, amountCol,
        rowsByCompany: companyCol ? countBy(rows, companyCol) : null,
        inRangeCount: inRange.length,
        inRangeAmountByCompany: companyCol && amountCol ? sumBy(inRange) : null,
        sampleRow: rows[0] ? Object.fromEntries(Object.entries(rows[0]).filter(([k]) => !piiCol.test(k))) : null,
      };
    }));
  }

  await writeFile(OUT, JSON.stringify(out, null, 2));
  return Response.json(out);
}
