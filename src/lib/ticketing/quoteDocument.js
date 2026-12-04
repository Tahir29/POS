// Customer quote for a ticket product at the estimate / CAD stage: the figures, and the printable page in the
// same layout as Lucira's quote sheet (Diamond · Metal · Gemstone · Making Charges, each with its offer %,
// then GST and totals). The page is opened in a new window and printed, so "Save as PDF" downloads it.

import APP_CONFIG from '@/constants/appConfig';

export const QUOTE_COMPANY = {
  name: 'Lucira Jewelry',
  address: ['Regd Office -1402-2, DLH Park, S.V Road,', 'Near MTNL Staff', 'Quarters, Goregaon (West), Mumbai -'],
};

// Shown at the bottom of every quote — keep identical across stores.
export const QUOTE_NOTES = [
  'All our diamonds are IGI certified Lab-Grown Diamonds.',
  'Since the design would be specifically made for you, there is a chance of a variance of 15% (more or less) in the gold usage.',
];

const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
// Amounts keep their paise until the end, and only the final total is rounded to the rupee —
// the same arithmetic as the workflow team's own figures (sub total + GST, then round off).
const paise = (n) => Math.round(n * 100) / 100;
const afterDiscount = (amount, pct) => paise(amount * (1 - Math.min(Math.max(num(pct), 0), 100) / 100));

/**
 * @param {{
 *   diamonds: { shape, quality, carat, pieces, rate }[],
 *   metal: { karat, weight, color, rate },
 *   gemstones: { shape, weight, color, rate }[],
 *   making: { weight, rate },
 *   discounts: { diamond, metal, gemstone, making },
 * }} q
 */
export function computeQuote(q) {
  const diamondRows = q.diamonds.map((d) => ({ ...d, total: paise(num(d.carat) * num(d.rate)) }));
  const gemRows = q.gemstones.map((g) => ({ ...g, total: paise(num(g.weight) * num(g.rate)) }));
  const diamond = diamondRows.reduce((t, r) => t + r.total, 0);
  const gemstone = gemRows.reduce((t, r) => t + r.total, 0);
  const metal = paise(num(q.metal.weight) * num(q.metal.rate));
  const making = paise(num(q.making.weight) * num(q.making.rate));

  const net = {
    diamond: afterDiscount(diamond, q.discounts.diamond),
    metal: afterDiscount(metal, q.discounts.metal),
    gemstone: afterDiscount(gemstone, q.discounts.gemstone),
    making: afterDiscount(making, q.discounts.making),
  };
  const before = paise(diamond + metal + gemstone + making);
  const netBefore = paise(net.diamond + net.metal + net.gemstone + net.making);
  const gst = paise(before * APP_CONFIG.TAX.GST_RATE);
  const netGst = paise(netBefore * APP_CONFIG.TAX.GST_RATE);
  return {
    diamondRows, gemRows,
    gross: { diamond, metal, gemstone, making },
    net,
    before, netBefore, gst, netGst,
    total: Math.round(before + gst),
    netTotal: Math.round(netBefore + netGst),
  };
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const amt = (n) => (n ? Math.round(n).toLocaleString('en-IN') : '');
const pct = (p) => `${num(p)}%`;
const fixed = (v, d = 3) => (v === '' || v == null ? '' : num(v).toFixed(d));

/** The full printable HTML document. */
export function buildQuoteHtml({ q, result, productId, category, imageUrl, dateLabel, customer = '', consultant = '', store = '' }) {
  const band = (left, right) => `<tr class="band"><td colspan="5">${left}</td><td colspan="2">${right}</td></tr>`;
  const disc = (gross, p, net) => `<td class="num">${gross ? pct(p) : ''}</td><td class="num b">${gross ? amt(net) : ''}</td>`;

  const diamondRows = result.diamondRows.length
    ? result.diamondRows.map((d, i) => `<tr>
        <td>${esc([d.shape, d.quality].filter(Boolean).join(', '))}</td>
        <td class="c">${fixed(d.carat)}</td><td class="c">${esc(d.pieces ?? '')}</td>
        <td class="c">${amt(num(d.rate))}</td><td class="num b">${amt(d.total)}</td>
        ${i === 0 ? `<td class="num" rowspan="${result.diamondRows.length}">${pct(q.discounts.diamond)}</td><td class="num b" rowspan="${result.diamondRows.length}">${amt(result.net.diamond)}</td>` : ''}
      </tr>`).join('')
    : '<tr><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';

  const gemRows = result.gemRows.map((g, i) => `<tr>
      <td>${esc(g.shape)}</td><td class="c">${fixed(g.weight)}</td><td class="c">${esc(g.color)}</td>
      <td class="c">${amt(num(g.rate))}</td><td class="num b">${amt(g.total)}</td>
      ${i === 0 ? `<td class="num" rowspan="${result.gemRows.length}">${pct(q.discounts.gemstone)}</td><td class="num b" rowspan="${result.gemRows.length}">${amt(result.net.gemstone)}</td>` : ''}
    </tr>`).join('');

  const savings = Math.round(result.total - result.netTotal);
  const info = [['Customer', customer], ['Jewelry Consultant', consultant], ['Store', store]].filter(([, v]) => v);
  const title = ['Lucira Quote', productId, customer].filter(Boolean).join(' - ');

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; background: #ececec; }
  .sheet { width: 210mm; max-width: 100%; min-height: 200mm; margin: 0 auto 24px; padding: 12mm; background: #fff; box-shadow: 0 2px 12px rgba(0,0,0,.15); }
  .toolbar { position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: center; gap: 12px; flex-wrap: wrap;
    padding: 10px 16px; margin-bottom: 16px; background: #5a413f; color: #fff; font-size: 13px; }
  .toolbar button { font: inherit; font-weight: 700; padding: 8px 16px; border-radius: 6px; border: 0; cursor: pointer; background: #fff; color: #5a413f; }
  .toolbar button.ghost { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.6); }
  .info td { font-size: 12px; background: #faf6f5; }
  .info .k { color: #666; }
  .save td { font-weight: 700; color: #1b6b3a; background: #eef8f1; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  td { border: 1px solid #222; padding: 4px 6px; vertical-align: middle; }
  .c { text-align: center; } .num { text-align: right; } .b { font-weight: 700; }
  .head td { border-color: #222; }
  .logo { width: 22%; text-align: center; }
  .logo img { max-width: 100%; max-height: 130px; object-fit: contain; display: block; margin: 0 auto; }
  .company { text-align: center; font-family: Georgia, 'Times New Roman', serif; font-size: 14px; line-height: 1.5; }
  .company .name { font-size: 16px; }
  .ref { text-align: center; font-size: 15px; }
  .ref .date { display: block; margin-top: 6px; font-size: 12px; color: #444; }
  .band td { background: #e8b7b3; font-weight: 700; text-align: center; font-size: 14px; }
  .colhead td { font-weight: 700; text-align: center; }
  .total td { font-weight: 700; }
  .hl { background: #ffff00; }
  .notes { border: 1px solid #222; border-top: 0; padding: 6px 8px; font-family: Georgia, 'Times New Roman', serif; font-size: 13px; line-height: 1.5; }
  .notes .t { font-weight: 700; }
  @media print {
    body { background: #fff; } .toolbar { display: none; }
    .sheet { width: auto; min-height: 0; margin: 0; padding: 0; box-shadow: none; }
    .band td, .hl, .info td, .save td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
<div class="toolbar">
  <span>Lucira quote ${esc(productId)} — choose <b>Save as PDF</b> as the destination to download it.</span>
  <button type="button" onclick="window.print()">Print / Save as PDF</button>
</div>
<div class="sheet">
<table>
  <colgroup><col style="width:22%"><col style="width:17%"><col style="width:17%"><col style="width:15%"><col style="width:9%"><col style="width:9%"><col style="width:11%"></colgroup>
  <tr class="head">
    <td class="logo" rowspan="2">${imageUrl ? `<img src="${esc(imageUrl)}" alt="Design">` : '&nbsp;'}</td>
    <td class="company" colspan="3"><span class="name">${esc(QUOTE_COMPANY.name)}</span><br>${QUOTE_COMPANY.address.map(esc).join('<br>')}</td>
    <td class="ref" colspan="3" rowspan="2">${esc(productId)}<span class="date">${esc(dateLabel)}</span></td>
  </tr>
  <tr class="head"><td class="company b" colspan="3">Product Category : ${esc(category ?? '')}</td></tr>
  ${info.length ? `<tr class="info"><td colspan="7">${info.map(([k, v]) => `<span class="k">${esc(k)}:</span> <b>${esc(v)}</b>`).join(' &nbsp;·&nbsp; ')}</td></tr>` : ''}

  ${band('Diamond', 'Diamond')}
  <tr class="colhead"><td>Shape, Color/Clarity</td><td>Carat Weight</td><td>No of Diamond</td><td>Price Per carat</td><td>Total</td><td>Offer</td><td>After Offer</td></tr>
  ${diamondRows}
  <tr class="total"><td class="c">Total</td><td></td><td></td><td></td><td class="num">${amt(result.gross.diamond)}</td><td></td><td class="num">${amt(result.net.diamond)}</td></tr>

  ${band('Metal', 'Metal')}
  <tr class="colhead"><td>Karat</td><td>Metal Weight</td><td>Metal Colour</td><td>Price Per Gram</td><td>Total</td><td>Offer</td><td>After Offer</td></tr>
  <tr><td class="c">${esc(q.metal.karat)}</td><td class="c">${fixed(q.metal.weight)}</td><td class="c">${esc(q.metal.color)}</td>
    <td class="c">${amt(num(q.metal.rate))}</td><td class="num b">${amt(result.gross.metal)}</td>${disc(result.gross.metal, q.discounts.metal, result.net.metal)}</tr>

  ${band('Gemstone', 'Gemstone')}
  <tr class="colhead"><td>Shape, Gemstone</td><td>Gemstone Weight</td><td>Gemstone Color</td><td>Price Per Gram</td><td>Total</td><td>Offer</td><td>After Offer</td></tr>
  ${gemRows}

  ${band('Making Charges', 'Making Charges')}
  <tr class="colhead"><td></td><td>Metal Weight</td><td></td><td>Price Per Gram</td><td>Total</td><td>Offer</td><td>After Offer</td></tr>
  <tr><td></td><td class="c">${fixed(q.making.weight, 2)}</td><td></td><td class="c">${amt(num(q.making.rate))}</td>
    <td class="num b">${amt(result.gross.making)}</td>${disc(result.gross.making, q.discounts.making, result.net.making)}</tr>

  <tr class="total"><td colspan="4" class="num">Total Amount Before GST</td><td class="num">${amt(result.before)}</td><td></td><td class="num">${amt(result.netBefore)}</td></tr>
  <tr class="total"><td colspan="4" class="num">GST @ ${Math.round(APP_CONFIG.TAX.GST_RATE * 100)}%</td><td class="num">${amt(result.gst)}</td><td></td><td class="num">${amt(result.netGst)}</td></tr>
  <tr class="total"><td colspan="4" class="num">Total Amount After GST</td><td class="num hl">${amt(result.total)}</td><td class="hl"></td><td class="num hl">${amt(result.netTotal)}</td></tr>
  ${savings > 0 ? `<tr class="save"><td colspan="6" class="num">You save</td><td class="num">${amt(savings)}</td></tr>` : ''}
</table>
<div class="notes"><span class="t">Note :</span><br>${QUOTE_NOTES.map(esc).join('<br>')}</div>
</div>
<script>
  window.addEventListener('load', function () {
    var imgs = Array.prototype.slice.call(document.images);
    Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }))
      .then(function () { setTimeout(function () { window.focus(); window.print(); }, 150); });
  });
</script>
</body></html>`;
}
