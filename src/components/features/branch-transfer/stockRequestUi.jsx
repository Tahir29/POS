'use client';

import { useState } from 'react';
import { Boxes } from 'lucide-react';

import { resolveImageSrc } from '@/lib/resolveImageSrc';

export const STOCK_CATEGORIES = [
  { id: 11, label: 'Jewellery' },
  { id: 12, label: 'Metal' },
  { id: 13, label: 'Stone' },
  { id: 14, label: 'Others' },
];

// Pearl soft tints (redesign 2026-12-28): rose over 180 days, amber over 90, green otherwise.
export const ageTone = (days) => (days > 180
  ? 'bg-[#FAE6E3] text-[#86352E] shadow-[inset_0_0_0_1px_rgba(194,97,90,0.22)]'
  : days > 90
    ? 'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25)]'
    : 'bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.22)]');

export function AgeBadge({ days, title }) {
  if (days == null) return null;
  return (
    <span title={title} className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${ageTone(days)}`}>
      {days} day{days === 1 ? '' : 's'}
    </span>
  );
}

export function Thumb({ src, alt = '' }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveImageSrc(src);
  if (!resolved || failed) {
    return (
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-(--pearl-edge) bg-[#FBF8F6] text-muted-foreground" aria-hidden="true">
        <Boxes className="h-4 w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small fixed thumbnail
    <img src={resolved} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-12 w-12 shrink-0 rounded-xl border border-(--pearl-edge) bg-[#FBF8F6] object-cover" />
  );
}

const TONES = {
  muted: 'bg-[#F6EEEC] text-[#5A413F]',
  amber: 'bg-[#FBF1DC] text-[#7A5524]',
  green: 'bg-[#E2F3E8] text-[#145C37]',
  red: 'bg-[#FAE6E3] text-[#86352E]',
  blue: 'bg-white text-primary shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
};

export function Chip({ tone = 'muted', children }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONES[tone]}`}>{children}</span>;
}

export const REQUEST_STATUS_UI = {
  requested: { label: 'Awaiting store', tone: 'amber' },
  store_accepted: { label: 'Awaiting HO', tone: 'amber' },
  store_declined: { label: 'Declined by store', tone: 'red' },
  approved: { label: 'Approved – to send', tone: 'blue' },
  rejected: { label: 'Rejected by HO', tone: 'red' },
  sent: { label: 'In transit', tone: 'blue' },
  received: { label: 'Received', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
  expired: { label: 'Expired', tone: 'muted' },
};

export function RequestStatusChip({ status }) {
  const ui = REQUEST_STATUS_UI[status] ?? { label: status, tone: 'muted' };
  return <Chip tone={ui.tone}>{ui.label}</Chip>;
}
