'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  Footprints, UserPlus, X, Search, SlidersHorizontal, UserRound, Megaphone, Gem, Wallet, ClipboardPen, StickyNote,
  Clock, ShoppingBag, CircleOff, Receipt, Store,
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import { StaggerList } from '@/components/shared/StaggerList';
import BottomSheet from '@/components/shared/BottomSheet';
import { FiltersSheetFooter, FILTERS_SHEET_FOOTER_CLS } from '@/components/shared/DocumentListFilters';
import { cn } from '@/lib/utils';
import ErrorBoundary from '@/components/shared/ErrorBoundary';
import WalkInRegisterForm from '@/components/features/customers/WalkInRegisterForm';
import TakeFeedbackButton from '@/components/features/voc/TakeFeedbackButton';
import { useCrmVisits } from '@/hooks/customer/useCrmVisits';
import { useSources } from '@/hooks/customer/useSources';
import { useCategories } from '@/hooks/catalog/useCategoryFilters';
import { selectActiveStoreId, selectActiveStoreName } from '@/store/slices/storeSlice';
import { todayDateString } from '@/lib/dateUtils';
import PhoneLink from '@/components/shared/PhoneLink';
import { formatAmountOrNull } from '@/lib/priceUtils';
import { WALKIN_PURPOSES } from '@/constants/walkin';

import { indianMobileFromQuery } from '@/lib/phoneFormat';

const isStoreWalkin = (visit) => !visit.source || /walk/i.test(visit.source);
const last4 = (mobile) => String(mobile ?? '').replace(/\D/g, '').slice(-4);
const visitKey = (mobile, iso) => `${last4(mobile)}|${iso ? new Date(iso).toDateString() : ''}`;
// Purposes saved with the OrnaVerse visit id match exactly; older ones take the purpose recorded closest to the walk-in that day.
function closestRecord(recordsByDay, visit) {
  const exact = recordsByDay.get(`id:${visit.visitId}`);
  if (exact) return exact[0];
  const candidates = recordsByDay.get(visitKey(visit.mobile, visit.visitedAt)) ?? [];
  const at = visit.visitedAt ? new Date(visit.visitedAt).getTime() : 0;
  return candidates.reduce((best, r) => (
    !best || Math.abs(new Date(r.recordedAt) - at) < Math.abs(new Date(best.recordedAt) - at) ? r : best
  ), null);
}
const istDay = (iso) => (iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(iso)) : null);
const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : n % 10] ?? 'th'}`;
const ALL = 'all';
const NOT_RECORDED = 'none';
const CONVERTING = ['Sales', 'Order'];
const STATUS = {
  WALKIN_NOT_PURCHASED: 'walkin_not_purchased',
  WALKIN_PURCHASED: 'walkin_purchased',
  PURCHASE_NO_WALKIN: 'purchase_no_walkin',
  OTHER_ONLY: 'other_only',
};
const STATUS_LABELS = {
  [STATUS.WALKIN_NOT_PURCHASED]: 'Walk-in (But Not Purchase)',
  [STATUS.WALKIN_PURCHASED]: 'Walk-in → Purchased',
  [STATUS.PURCHASE_NO_WALKIN]: 'Purchased (no walk-in recorded)',
  [STATUS.OTHER_ONLY]: 'Other activity only',
};

function fmtVisitedAt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// Redesign 2026-12-29 (Pearl): soft status tints, the same as orders, repair and transfers.
const STATUS_TONE = {
  [STATUS.WALKIN_NOT_PURCHASED]: 'bg-[#F8EBD5] text-[#6F4A1B]',
  [STATUS.WALKIN_PURCHASED]: 'bg-[#E2F3E8] text-[#145C37]',
  [STATUS.PURCHASE_NO_WALKIN]: 'bg-[#E8EEF8] text-[#2F4A7A]',
  [STATUS.OTHER_ONLY]: 'bg-[#F3EFED] text-[#6B5B58]',
};
const CHIP = 'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold';

function initials(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function Line({ icon: Icon, children }) {
  if (!children) return null;
  return (
    <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
      <Icon size={13} className="shrink-0 text-primary/55" aria-hidden="true" />
      <span className="truncate" title={typeof children === 'string' ? children : undefined}>{children}</span>
    </div>
  );
}

function VisitCard({ visit }) {
  const { detail, record } = visit;
  const recordedBy = record?.recordedBy ? `Recorded by ${record.recordedBy}` : null;
  return (
    <div className="app-tile flex flex-col overflow-hidden rounded-3xl">
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
            {initials(visit.customerName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight text-foreground">{visit.customerName ?? 'Unknown customer'}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{visit.mobile ? <PhoneLink phone={visit.mobile} /> : '—'}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock size={12} aria-hidden="true" />
            {fmtVisitedAt(visit.visitedAt)}
          </p>
          <span className={cn(CHIP, STATUS_TONE[visit.status])}>
            {visit.converted && <ShoppingBag size={10} className="mr-1" aria-hidden="true" />}
            {STATUS_LABELS[visit.status]}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {record?.purpose
            ? <span className={cn(CHIP, 'bg-[#F6EEEC] text-primary')}>Purpose: {record.purpose}</span>
            : visit.hasWalkin && <span className={cn(CHIP, 'bg-white text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]')}>Purpose not recorded</span>}
          {visit.visitNumber && (
            <span className={cn(CHIP, 'bg-[#F6EEEC] text-primary')}>{visit.visitNumber === 1 ? 'First visit' : `${ordinal(visit.visitNumber)} visit`}</span>
          )}
          {detail && (
            <span className={cn(CHIP, detail.isCustomer ? 'bg-[#E2F3E8] text-[#145C37]' : 'bg-white text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]')}>
              {detail.isCustomer ? 'Registered customer' : 'Not yet a customer'}
            </span>
          )}
        </div>

        {visit.events.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-2xl bg-[#FBF8F6] p-3 text-[12px] shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {visit.hasWalkin ? 'Logged after this walk-in' : 'Logged in OrnaVerse'}
            </span>
            {visit.events.map((e, i) => (
              <div key={`${e.source}-${e.visitedAt}-${i}`} className="flex items-center justify-between gap-2">
                <span className={cn('flex items-center gap-1.5', CONVERTING.includes(e.source) ? 'font-semibold text-[#145C37]' : 'text-foreground')}>
                  <span className={cn('size-1.5 rounded-full', CONVERTING.includes(e.source) ? 'bg-[#2FA265]' : 'bg-primary/40')} aria-hidden="true" />
                  {e.source}
                </span>
                <span className="tabular-nums text-muted-foreground">{fmtVisitedAt(e.visitedAt)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Line icon={UserRound}>{detail?.jc ? `JC: ${detail.jc}` : null}</Line>
          {/* OrnaVerse copies the customer's registration source onto every visit — it is not this visit's purpose. */}
          <Line icon={Megaphone}>{visit.sourceName ? `Lead source (at registration): ${visit.sourceName}` : null}</Line>
          <Line icon={Gem}>{visit.interests ? `Interest: ${visit.interests}` : null}</Line>
          <Line icon={Wallet}>{formatAmountOrNull(detail?.budget) ? `Budget: ${formatAmountOrNull(detail.budget)}` : null}</Line>
          <Line icon={StickyNote}>{visit.notes || detail?.notes}</Line>
        </div>
      </div>

      <div className="flex min-h-14 items-center justify-between gap-3 border-t border-(--pearl-edge) bg-[#FBF8F6] px-4 py-2.5">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {recordedBy && <><ClipboardPen size={12} className="shrink-0" aria-hidden="true" /><span className="truncate">{recordedBy}</span></>}
        </span>
        <TakeFeedbackButton mobile={visit.mobile} name={visit.customerName} size="sm" className="h-9 shrink-0 rounded-full bg-white" />
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options, emptyNote }) {
  const isEmpty = !!emptyNote && options.length <= 1;
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      <Select value={value} onValueChange={onChange} disabled={isEmpty}>
        <SelectTrigger className="h-11 w-full rounded-xl bg-white" aria-label={label}><SelectValue /></SelectTrigger>
        <SelectContent className="max-h-72 overflow-y-auto">
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
      {isEmpty && <span className="text-[11px] text-muted-foreground">{emptyNote}</span>}
    </div>
  );
}

/** Summary tile; the status ones double as a quick filter (tap again to clear). */
function StatTile({ icon: Icon, label, value, tone, on, onClick }) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      {...(onClick ? { type: 'button', onClick, 'aria-pressed': on } : {})}
      className={cn(
        'flex min-h-[84px] flex-col justify-between gap-2 rounded-2xl p-3.5 text-left transition-all duration-standard ease-premium',
        on
          ? 'bg-primary text-primary-foreground shadow-[0_10px_22px_-12px_rgba(90,65,63,0.85)]'
          : 'bg-white shadow-[inset_0_0_0_1px_var(--pearl-edge),0_4px_12px_-10px_rgba(40,30,28,0.3)]',
        onClick && !on && 'hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_var(--pearl-edge-warm),0_10px_18px_-12px_rgba(40,30,28,0.35)] active:scale-[0.98]',
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className={cn('flex size-7 items-center justify-center rounded-full', on ? 'bg-white/20 text-white' : tone)}>
          <Icon size={13} aria-hidden="true" />
        </span>
        <span className={cn('min-w-0 truncate text-xl font-semibold leading-none tabular-nums', !on && 'text-foreground')}>{value}</span>
      </span>
      <span className={cn('line-clamp-2 text-[11px] font-semibold leading-tight', on ? 'text-white/90' : 'text-muted-foreground')}>{label}</span>
    </Comp>
  );
}

export default function WalkInsPage() {
  const companyId   = useSelector(selectActiveStoreId);
  const companyName = useSelector(selectActiveStoreName);

  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [purposeFilter, setPurposeFilter] = useState(ALL);
  const [jcFilter, setJcFilter] = useState(ALL);
  const [sourceFilter, setSourceFilter] = useState(ALL);
  const [activityFilter, setActivityFilter] = useState(ALL);
  const [outcomeFilter, setOutcomeFilter] = useState(ALL);
  const [visitTypeFilter, setVisitTypeFilter] = useState(ALL);
  const [customerFilter, setCustomerFilter] = useState(ALL);

  const { visits, isLoading, isError, refetch } = useCrmVisits(companyId);
  const { sources } = useSources();
  const { data: categories = [] } = useCategories();

  // Purpose and who recorded it (POS DB), matched to OrnaVerse's visit by mobile + day.
  const { data: recordByVisit = new Map() } = useQuery({
    queryKey: ['walkin-purposes', companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const res = await fetch(`/api/walkins/visits?company_id=${companyId}`);
      // Throw so react-query retries — a transient OrnaVerse timeout must not read as "no purposes recorded".
      if (!res.ok) throw new Error(`Walk-in purposes failed to load (${res.status})`);
      const rows = (await res.json()).visits ?? [];
      const byDay = new Map();
      for (const r of rows) {
        if (r.ovVisitId != null) {
          byDay.set(`id:${r.ovVisitId}`, [r]);
          continue;
        }
        const key = visitKey(r.mobileKey, r.recordedAt);
        if (!byDay.has(key)) byDay.set(key, []);
        byDay.get(key).push(r);
      }
      return byDay;
    },
  });

  // One card per OrnaVerse walk-in entry. Like OrnaVerse, every later action by the same customer (Order, Sales,
  // Receipt, Scheme receipt, Repair…) is its own visit row — here each is logged against the walk-in it followed,
  // up to their next walk-in. Actions by a customer with no earlier walk-in get one card per day.
  const dayGroups = useMemo(() => {
    const time = (v) => (v.visitedAt ? new Date(v.visitedAt).getTime() : 0);
    const byPerson = new Map();
    for (const v of visits) {
      const person = v.leadId ?? last4(v.mobile);
      if (!byPerson.has(person)) byPerson.set(person, []);
      byPerson.get(person).push(v);
    }
    const cards = [];
    for (const list of byPerson.values()) {
      let current = null;
      const orphanDays = new Map();
      for (const v of [...list].sort((a, b) => time(a) - time(b))) {
        if (isStoreWalkin(v)) {
          current = { walkin: v, rows: [v] };
          cards.push(current);
        } else if (current) {
          current.rows.push(v);
        } else {
          const day = v.visitedAt ? new Date(v.visitedAt).toDateString() : v.visitId;
          if (!orphanDays.has(day)) {
            orphanDays.set(day, { walkin: null, rows: [] });
            cards.push(orphanDays.get(day));
          }
          orphanDays.get(day).rows.push(v);
        }
      }
    }
    return cards.map(({ walkin, rows }) => {
      const events = rows.filter((v) => !isStoreWalkin(v))
        .sort((a, b) => time(a) - time(b))
        .map((v) => ({ source: v.source, visitedAt: v.visitedAt }));
      const activities = [...new Set(events.map((e) => e.source))];
      const converted = activities.some((a) => CONVERTING.includes(a));
      const base = walkin ?? rows[rows.length - 1];
      const status = walkin
        ? (converted ? STATUS.WALKIN_PURCHASED : STATUS.WALKIN_NOT_PURCHASED)
        : (converted ? STATUS.PURCHASE_NO_WALKIN : STATUS.OTHER_ONLY);
      return { ...base, hasWalkin: !!walkin, events, activities, converted, status };
    }).sort((a, b) => time(b) - time(a));
  }, [visits]);
  const storeVisits = dayGroups;
  const leadIds = useMemo(() => [...new Set(storeVisits.map((v) => v.leadId).filter((id) => id != null))].sort(), [storeVisits]);

  // JC, source, interest and budget live once on the customer record in OrnaVerse.
  const { data: details = {} } = useQuery({
    queryKey: ['walkin-details', companyId, leadIds.join(',')],
    enabled: leadIds.length > 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const res = await fetch('/api/walkins/details', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ids: leadIds }) });
      return res.ok ? (await res.json()).details ?? {} : {};
    },
  });

  const enriched = useMemo(() => {
    const sourceNames = new Map(sources.map((s) => [s.source_id ?? s.id, s.source_name ?? s.name]));
    const typeNames = new Map(categories.map((c) => [c.type_id, c.type_name]));
    const seen = new Map();
    const numbers = new Map();
    for (const v of [...dayGroups].filter((g) => g.hasWalkin).reverse()) {
      const key = v.leadId ?? last4(v.mobile);
      seen.set(key, (seen.get(key) ?? 0) + 1);
      numbers.set(v.visitId, seen.get(key));
    }
    return storeVisits.map((v) => {
      const detail = details[v.leadId] ?? null;
      return {
        ...v,
        detail,
        record: v.hasWalkin ? closestRecord(recordByVisit, v) : null,
        visitNumber: numbers.get(v.visitId) ?? null,
        sourceName: detail?.sourceId ? sourceNames.get(detail.sourceId) ?? null : null,
        interests: (detail?.interestTypeIds ?? []).map((id) => typeNames.get(id)).filter(Boolean).join(', ') || null,
      };
    });
  }, [storeVisits, dayGroups, details, recordByVisit, sources, categories]);

  const jcOptions = useMemo(() => [...new Set(enriched.map((v) => v.detail?.jc).filter(Boolean))].sort(), [enriched]);
  const activityOptions = useMemo(() => [...new Set(enriched.flatMap((v) => v.activities))].sort(), [enriched]);
  const sourceOptions = useMemo(() => [...new Set([
    ...sources.map((s) => s.source_name ?? s.name),
    ...enriched.map((v) => v.sourceName),
  ].filter(Boolean))].sort(), [sources, enriched]);
  const purposeOptions = useMemo(() => {
    const recorded = enriched.map((v) => v.record?.purpose).filter(Boolean);
    return [...new Set([...WALKIN_PURPOSES.filter((p) => p !== 'Walk-in'), ...recorded])];
  }, [enriched]);

  const term = indianMobileFromQuery(search) ?? search.trim().toLowerCase();
  const filtered = enriched.filter((v) => {
    const day = istDay(v.visitedAt);
    if (fromDate && (!day || day < fromDate)) return false;
    if (toDate && (!day || day > toDate)) return false;
    if (purposeFilter === NOT_RECORDED ? !!v.record : purposeFilter !== ALL && v.record?.purpose !== purposeFilter) return false;
    if (jcFilter !== ALL && v.detail?.jc !== jcFilter) return false;
    if (sourceFilter !== ALL && v.sourceName !== sourceFilter) return false;
    if (activityFilter !== ALL && !v.activities.includes(activityFilter)) return false;
    if (outcomeFilter !== ALL && v.status !== outcomeFilter) return false;
    if (visitTypeFilter !== ALL && (visitTypeFilter === 'first') !== (v.visitNumber === 1)) return false;
    if (customerFilter !== ALL && (customerFilter === 'customer') !== !!v.detail?.isCustomer) return false;
    if (term && !(v.customerName?.toLowerCase().includes(term) || String(v.mobile ?? '').includes(term))) return false;
    return true;
  });

  const hasFilters = !!fromDate || !!toDate || purposeFilter !== ALL || jcFilter !== ALL || sourceFilter !== ALL
    || activityFilter !== ALL || outcomeFilter !== ALL
    || visitTypeFilter !== ALL || customerFilter !== ALL;
  const clearFilters = () => {
    setFromDate(''); setToDate(''); setPurposeFilter(ALL); setJcFilter(ALL); setSourceFilter(ALL);
    setActivityFilter(ALL); setOutcomeFilter(ALL);
    setVisitTypeFilter(ALL); setCustomerFilter(ALL);
  };

  const filterCount = [fromDate || toDate, purposeFilter !== ALL, jcFilter !== ALL, sourceFilter !== ALL, activityFilter !== ALL,
    outcomeFilter !== ALL, visitTypeFilter !== ALL, customerFilter !== ALL].filter(Boolean).length;
  const toggleOutcome = (status) => setOutcomeFilter((cur) => (cur === status ? ALL : status));
  const countOf = (status) => filtered.filter((v) => v.status === status).length;
  const walkinCount = filtered.filter((v) => v.hasWalkin).length;
  const purposeCounts = filtered.reduce((m, v) => (v.record?.purpose ? m.set(v.record.purpose, (m.get(v.record.purpose) ?? 0) + 1) : m), new Map());
  const topPurpose = [...purposeCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  // Redesign 2026-12-29 (Pearl): store line + Register button, a glass search/filter bar,
  // summary tiles (the status ones filter the list), and pearl visit cards.
  return (
    <div className="flex w-full flex-col gap-4 p-4 pb-10 md:p-6 md:pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <Store size={14} className="shrink-0 text-primary/70" aria-hidden="true" />
          <span className="truncate">{companyName ? `Logged for ${companyName}` : 'Logged for the active store'}</span>
        </p>
        <Button
          type="button"
          onClick={() => setIsRegisterOpen(true)}
          className="h-11 w-full shrink-0 gap-2 rounded-xl px-4 font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:w-auto"
        >
          <UserPlus size={16} aria-hidden="true" />
          Register Walk-in
        </Button>
      </div>

      <div className="glass-strong sticky top-2 z-10 flex items-center gap-2 rounded-2xl p-2.5">
        <div className="relative min-w-0 flex-1">
          <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            inputMode="search"
            placeholder="Search by name or mobile"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full rounded-xl bg-white pl-9 pr-9"
            aria-label="Search walk-ins"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsFilterOpen(true)}
          aria-label="Filters"
          className="h-11 shrink-0 gap-2 rounded-xl border-(--pearl-edge) bg-white px-3.5 text-sm font-medium text-foreground shadow-[var(--pearl-shadow)] hover:bg-white sm:px-4"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Filters</span>
          {filterCount > 0 && (
            <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">
              {filterCount}
            </span>
          )}
        </Button>
        {hasFilters && (
          <Button type="button" variant="ghost" onClick={clearFilters} className="hidden h-11 shrink-0 gap-1.5 rounded-xl px-3 text-muted-foreground hover:bg-white/70 hover:text-foreground md:flex">
            <X size={14} aria-hidden="true" />
            Clear
          </Button>
        )}
      </div>

      {!isLoading && !isError && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <StatTile icon={Footprints} label="Walk-ins" value={walkinCount} tone="bg-[#F6EEEC] text-primary" />
          <StatTile
            icon={CircleOff}
            label={STATUS_LABELS[STATUS.WALKIN_NOT_PURCHASED]}
            value={countOf(STATUS.WALKIN_NOT_PURCHASED)}
            tone="bg-[#F8EBD5] text-[#6F4A1B]"
            on={outcomeFilter === STATUS.WALKIN_NOT_PURCHASED}
            onClick={() => toggleOutcome(STATUS.WALKIN_NOT_PURCHASED)}
          />
          <StatTile
            icon={ShoppingBag}
            label={STATUS_LABELS[STATUS.WALKIN_PURCHASED]}
            value={countOf(STATUS.WALKIN_PURCHASED)}
            tone="bg-[#E2F3E8] text-[#145C37]"
            on={outcomeFilter === STATUS.WALKIN_PURCHASED}
            onClick={() => toggleOutcome(STATUS.WALKIN_PURCHASED)}
          />
          <StatTile
            icon={Receipt}
            label={STATUS_LABELS[STATUS.PURCHASE_NO_WALKIN]}
            value={countOf(STATUS.PURCHASE_NO_WALKIN)}
            tone="bg-[#E8EEF8] text-[#2F4A7A]"
            on={outcomeFilter === STATUS.PURCHASE_NO_WALKIN}
            onClick={() => toggleOutcome(STATUS.PURCHASE_NO_WALKIN)}
          />
          <div className="col-span-2 sm:col-span-2 lg:col-span-1">
            <StatTile icon={Gem} label="Top purpose" value={topPurpose ? `${topPurpose[0]} (${topPurpose[1]})` : '—'} tone="bg-[#F6EEEC] text-primary" />
          </div>
        </div>
      )}

      <ErrorBoundary resetKey="visits" fallbackTitle="Could not display the visit log.">
        <StaggerList className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {isLoading ? (
            <InlineLoader className="col-span-full py-16" label="Loading visits…" />
          ) : isError ? (
            <ErrorState className="app-card col-span-full rounded-3xl" title="Failed to load the visit log." onRetry={() => refetch()} />
          ) : filtered.length === 0 ? (
            <EmptyState
              className="app-card col-span-full rounded-3xl border-0 py-14"
              icon={Footprints}
              title={hasFilters || term ? 'No walk-ins match these filters.' : 'No walk-ins logged for this store yet.'}
            />
          ) : (
            filtered.map((visit) => <VisitCard key={visit.visitId} visit={visit} />)
          )}
        </StaggerList>
      </ErrorBoundary>

      <BottomSheet
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        title="Filters"
        footerClassName={FILTERS_SHEET_FOOTER_CLS}
        footer={<FiltersSheetFooter onClearAll={clearFilters} onApply={() => setIsFilterOpen(false)} />}
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-foreground">Visit date</span>
            <div className="flex items-center gap-2">
              <Input type="date" value={fromDate} max={toDate || todayDateString()} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" className="h-11 min-w-0 flex-1 rounded-xl bg-white" />
              <span className="text-muted-foreground text-sm shrink-0">to</span>
              <Input type="date" value={toDate} min={fromDate || undefined} max={todayDateString()} onChange={(e) => setToDate(e.target.value)} aria-label="To date" className="h-11 min-w-0 flex-1 rounded-xl bg-white" />
            </div>
          </div>
          <FilterSelect
            label="Purpose"
            value={purposeFilter}
            onChange={setPurposeFilter}
            options={[{ value: ALL, label: 'Any purpose' }, ...purposeOptions.map((p) => ({ value: p, label: p })), { value: NOT_RECORDED, label: 'Not recorded' }]}
          />
          <FilterSelect
            label="Jewelry Consultant"
            value={jcFilter}
            onChange={setJcFilter}
            options={[{ value: ALL, label: 'All consultants' }, ...jcOptions.map((n) => ({ value: n, label: n }))]}
            emptyNote="No consultant saved on these customers in OrnaVerse yet."
          />
          <FilterSelect
            label="Visit type"
            value={visitTypeFilter}
            onChange={setVisitTypeFilter}
            options={[{ value: ALL, label: 'All visits' }, { value: 'first', label: 'First visit' }, { value: 'repeat', label: 'Repeat visit' }]}
          />
          <FilterSelect
            label="Customer status"
            value={customerFilter}
            onChange={setCustomerFilter}
            options={[{ value: ALL, label: 'All' }, { value: 'customer', label: 'Registered customer' }, { value: 'lead', label: 'Not yet a customer' }]}
          />
          <FilterSelect
            label="Lead source (at registration)"
            value={sourceFilter}
            onChange={setSourceFilter}
            options={[{ value: ALL, label: 'All sources' }, ...sourceOptions.map((n) => ({ value: n, label: n }))]}
          />
          <FilterSelect
            label="Activity logged"
            value={activityFilter}
            onChange={setActivityFilter}
            options={[{ value: ALL, label: 'Any activity' }, ...activityOptions.map((n) => ({ value: n, label: n }))]}
          />
          <FilterSelect
            label="Status"
            value={outcomeFilter}
            onChange={setOutcomeFilter}
            options={[{ value: ALL, label: 'All statuses' }, ...Object.values(STATUS).map((s) => ({ value: s, label: STATUS_LABELS[s] }))]}
          />
        </div>
      </BottomSheet>

      <BottomSheet isOpen={isRegisterOpen} onClose={() => setIsRegisterOpen(false)} title="Register Walk-in" maxWidth="max-w-2xl">
        <WalkInRegisterForm onRegistered={() => setIsRegisterOpen(false)} />
      </BottomSheet>
    </div>
  );
}
