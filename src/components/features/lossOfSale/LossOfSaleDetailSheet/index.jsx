'use client';

import BottomSheet from '@/components/shared/BottomSheet';
import PhoneLink from '@/components/shared/PhoneLink';
import { answerText } from '@/lib/lossOfSale/questions';

const formatWhen = (date) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(date));

// Redesign 2026-12-29 (Pearl): customer card, facts as small tiles, answers as soft tiles.
function Field({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground wrap-break-word whitespace-pre-line">{value || '—'}</dd>
    </div>
  );
}

function initialsOf(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function LossOfSaleDetailSheet({ record, onClose }) {
  return (
    <BottomSheet isOpen={!!record} onClose={onClose} title="Loss of sale" maxWidth="max-w-lg">
      {record && (
        <div className="flex flex-col gap-4">
          <div className="app-card flex items-center gap-3 rounded-2xl p-4">
            <span className="brand-coin flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {initialsOf(record.customer?.name)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-foreground">{record.customer?.name || '—'}</p>
              <div className="truncate text-sm text-muted-foreground">
                {record.customer?.mobile ? <PhoneLink phone={record.customer.mobile} /> : 'No mobile'}
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#FAE6E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#86352E]">No sale</span>
          </div>
          <dl className="grid grid-cols-2 gap-2">
            <Field label="Date" value={formatWhen(record.submitted_at)} />
            <Field label="Store" value={[record.store?.name, record.store?.code].filter(Boolean).join(' · ')} />
            <Field label="Jewelry Consultant" value={record.jc?.name} />
            <Field label="Recorded" value={`${record.source === 'end_visit' ? 'At end of visit' : 'New record'} · ${record.submitted_by ?? ''}`} />
          </dl>
          <div className="flex flex-col gap-2">
            <p className="app-section-title">Answers</p>
            <dl className="flex flex-col gap-2">
              {(record.answers ?? []).map((a) => (
                <div key={a.id} className="flex flex-col gap-0.5 rounded-xl bg-white px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                  <dt className="text-xs text-muted-foreground">{a.question}</dt>
                  <dd className="text-sm font-semibold text-foreground wrap-break-word whitespace-pre-line">{answerText(a) || '—'}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
