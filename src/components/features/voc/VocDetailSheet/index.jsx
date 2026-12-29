'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import BottomSheet from '@/components/shared/BottomSheet';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import PhoneLink from '@/components/shared/PhoneLink';
import { useDeleteVoc } from '@/hooks/voc/useVoc';
import { QUESTIONS, answerLabel } from '@/lib/voc/questions';

const formatWhen = (date) => new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}).format(new Date(date));

// Redesign 2026-12-29 (Pearl): customer card on top, visit facts as small tiles, each answer as
// its own soft tile with the question number, referrals as a pearl list. Same data and actions.
function Field({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground wrap-break-word">{value || '—'}</dd>
    </div>
  );
}

function initialsOf(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export default function VocDetailSheet({ response, onClose, canManage }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteVoc = useDeleteVoc();

  const handleDelete = () => {
    deleteVoc.mutate(response?.id, {
      onSuccess: () => {
        toast.success('Feedback deleted.');
        onClose();
      },
      onError: (err) => toast.error(err.message),
    });
  };

  return (
    <>
      <BottomSheet
        isOpen={!!response}
        onClose={onClose}
        title="Feedback"
        maxWidth="max-w-lg"
        footer={canManage && response ? (
          <div className="flex gap-2">
            <Button asChild variant="outline" className="h-11 flex-1 gap-1.5 rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white">
              <Link href={`/voc/${response.id}/edit`}><Pencil size={15} aria-hidden="true" /> Edit</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 gap-1.5 rounded-xl border-[#F1D3CF] bg-[#FDF3F1] text-[#86352E] hover:bg-[#FAE6E3] hover:text-[#86352E]"
              onClick={() => setConfirmOpen(true)}
              disabled={deleteVoc.isPending}
            >
              <Trash2 size={15} aria-hidden="true" /> Delete
            </Button>
          </div>
        ) : null}
      >
        {response && (
          <div className="flex flex-col gap-4">
            <div className="app-card flex items-center gap-3 rounded-2xl p-4">
              <span className="brand-coin flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                {initialsOf(response.customer.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-foreground">{response.customer.name || '—'}</p>
                <div className="truncate text-sm text-muted-foreground">
                  {response.customer.mobile ? <PhoneLink phone={response.customer.mobile} /> : 'No mobile'}
                </div>
                {response.customer.email && <p className="truncate text-xs text-muted-foreground">{response.customer.email}</p>}
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <Field label="Customer ID" value={response.customer.party_id} />
              <Field label="Store" value={response.store.name} />
              <Field label="Jewelry Consultant" value={response.jc.name} />
              <Field label="Submitted" value={formatWhen(response.submitted_at)} />
              <Field label="By" value={response.submitted_by} />
              {response.updated_at && <Field label="Edited" value={`${formatWhen(response.updated_at)} · ${response.updated_by}`} />}
            </dl>
            <div className="flex flex-col gap-2">
              <p className="app-section-title">Answers</p>
              <ol className="flex flex-col gap-2">
                {QUESTIONS.filter((q) => response.answers[q.id] !== undefined).map((q) => (
                  <li key={q.id} className="flex gap-3 rounded-xl bg-white px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-[#F6EEEC] text-[11px] font-semibold text-primary" aria-hidden="true">
                      {q.id.slice(1)}
                    </span>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p className="text-xs text-muted-foreground"><span className="sr-only">{q.id.slice(1)}. </span>{q.text}</p>
                      <p className="text-sm font-semibold text-foreground">{answerLabel(q.id, response.answers[q.id], response.other_text)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {response.referrals?.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="app-section-title">Referrals</p>
                <ul className="flex flex-col divide-y divide-(--pearl-edge) overflow-hidden rounded-xl bg-white shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                  {response.referrals.map((r) => (
                    <li key={`${r.name}-${r.mobile}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                      <span className="min-w-0 truncate text-foreground">{r.name}</span>
                      <PhoneLink phone={r.mobile} className="shrink-0 tabular-nums text-primary" />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      <ConfirmDialog
        isOpen={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete this feedback?"
        description="It is removed from the list and reports. A copy is kept in the audit log."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </>
  );
}
