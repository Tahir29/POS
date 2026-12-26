'use client';

// Product page stock tag (redesign 2026-12-26): the status colour is the tag itself — a soft
// tint of green / amber / rose with darker text in the same hue and a faint matching edge,
// so it reads clearly on the white photo without shouting. Used on the photo and in the
// variant row. The shared StockStatusBadge (cart etc.) is unchanged.
const TAGS = {
  in_stock:    { label: 'In Stock',      tone: 'bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.22)]' },
  out_stock:   { label: 'Made to Order', tone: 'bg-[#FAE6E3] text-[#86352E] shadow-[inset_0_0_0_1px_rgba(194,97,90,0.22)]' },
  other_store: { label: 'Other Store',   tone: 'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25)]' },
  error:       { label: 'Stock Unknown', tone: 'bg-[#F1ECEA] text-foreground/75 shadow-[inset_0_0_0_1px_var(--pearl-edge)]' },
};

export default function ProductStockTag({ status, className = '' }) {
  const tag = status ? TAGS[status] : null;
  if (!tag) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${tag.tone} ${className}`}
    >
      {tag.label}
    </span>
  );
}
