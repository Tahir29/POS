'use client';

import { Receipt } from 'lucide-react';
import { formatAmount as money } from '@/lib/priceUtils';

function Segment({ label, value, muted = false, subtitle }) {
  return (
    <div
      className={[
        'flex min-w-26 flex-1 justify-between basis-24 flex-col gap-1 rounded-xl px-3 py-2.5',
        'bg-[#FBF8F6] shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
      ].join(' ')}
    >
      <span className="text-[11px] font-medium text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-semibold tabular-nums text-foreground">
        {money(value)}
      </span>
      {subtitle && (
        <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
          {subtitle}
        </span>
      )}
    </div>
  );
}

/**
 * @param {{ priced: object|null }} props
 */
export default function PriceBreakdown({ priced, showComponents = false }) {
  if (!priced) return null;
  const materialSegments = [
    { label: 'Metal',        value: priced.metal_amount,       subtitle: priced.net_weight > 0 ? `${priced.net_weight} g` : null },
    { label: 'Diamond',      value: priced.diamond_amount,      subtitle: priced.diamond_pieces > 0 ? `${priced.diamond_pieces} pcs · ${priced.diamond_weight} ct` : null },
    { label: 'Stone',        value: priced.stone_amount,        subtitle: priced.stone_pieces > 0 ? `${priced.stone_pieces} pcs · ${priced.stone_weight} ct` : null },
    { label: 'Colour Stone', value: priced.color_stone_amount,  subtitle: priced.color_stone_pieces > 0 ? `${priced.color_stone_pieces} pcs · ${priced.color_stone_weight} ct` : null },
    { label: 'Other',        value: priced.other_amount,        subtitle: priced.other_pieces > 0 ? `${priced.other_pieces} pcs · ${priced.other_weight} ct` : null },
  ].filter((s) => s.value > 0);

  return (
    <div className="overflow-hidden app-card ">
      <div className="flex items-center gap-2.5 px-4 pt-4 sm:px-5">
        <span className="app-icon-badge size-8 shrink-0">
          <Receipt size={14} aria-hidden="true" />
        </span>
        <h3 className="app-section-title">
          Price Breakdown
        </h3>
      </div>

      <div className="flex flex-wrap gap-2 px-4 py-3 sm:gap-2.5 sm:px-5 sm:py-4">
        {materialSegments.map((s) => (
          <Segment key={s.label} label={s.label} value={s.value} subtitle={showComponents ? s.subtitle : null} />
        ))}
        {priced.item_labour > 0 && (
          <Segment label="Making Charges" value={priced.item_labour} />
        )}
        <Segment label="Subtotal" value={priced.sub_total} muted />
        <Segment label="Taxable Amount" value={priced.taxable_amount} muted />
        <Segment label="Tax (GST)" value={priced.tax_amount} muted />
      </div>

      <div className="mx-3 mb-3 flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)] sm:mx-4 sm:mb-4">
        <span className="text-xs font-semibold text-[#6E4A1C] sm:text-sm">Total (incl. GST)</span>
        <span className="text-base font-semibold tabular-nums text-primary sm:text-lg">
          {money(priced.net_amount)}
        </span>
      </div>
    </div>
  );
}
