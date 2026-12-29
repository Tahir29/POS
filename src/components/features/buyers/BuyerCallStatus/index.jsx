'use client';

import { PhoneCall, PhoneOutgoing, CalendarClock, Store, CheckCircle2, AlertTriangle, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CALL_OUTCOME_LABELS } from '@/constants/buyerCalls';
import {
  callStatusLabel, timeAgo, formatCallTime, isFollowUpDue, isSameJc, lastContactAt,
} from '@/lib/buyers/buyerCallDisplay';

function JcCheck({ caller, buyerJc, matches }) {
  if (matches == null && (!caller || !buyerJc)) return null;
  return (matches ?? isSameJc(caller, buyerJc)) ? (
    <span className="inline-flex items-center gap-1 text-[#145C37]">
      <CheckCircle2 size={12} aria-hidden="true" /> own JC
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[#6F4A1B]">
      <AlertTriangle size={12} aria-hidden="true" /> not buyer&rsquo;s JC
    </span>
  );
}

/** The call block on a buyer card: buyer's JC, the last call and its outcome, any open follow-up, and the Log call button. */
export default function BuyerCallStatus({ status, buyerJc, onLogCall }) {
  const { lastCall, lastLog, openFollowUp } = status ?? {};
  const lastAt = lastContactAt(status);
  const logIsNewest = lastLog && (!lastCall || new Date(lastLog.createdAt) >= new Date(lastCall.startTime));
  const caller = logIsNewest ? lastLog.jcName : lastCall?.agentName;
  const due = isFollowUpDue(status);

  return (
    // Redesign 2026-12-29 (Pearl): sits in the card's foot band — called (green) vs not called
    // (plain), follow-ups as soft chips, and a round Log call button.
    <div className="flex flex-col gap-2 text-[13px] text-muted-foreground">
      {buyerJc && (
        <div className="flex items-center gap-2">
          <UserRound size={13} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span className="truncate">JC: {buyerJc}</span>
        </div>
      )}

      {lastAt ? (
        <div className="flex items-start gap-2 rounded-xl bg-[#EEF8F1] px-3 py-2 text-[#145C37] shadow-[inset_0_0_0_1px_#CBE8D5]">
          <PhoneOutgoing size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold">
              Already called · {formatCallTime(new Date(lastAt).toISOString())}
            </span>
            <span>
              {caller ? `by ${caller}` : 'JC not tagged'}
              {lastCall && !logIsNewest ? ` · ${callStatusLabel(lastCall.status)}` : ''}
              {status.callCount > 1 ? ` · ${status.callCount} calls` : ''}
              {` · ${timeAgo(new Date(lastAt).toISOString())}`}
            </span>
            <JcCheck caller={caller} buyerJc={buyerJc} matches={logIsNewest ? lastLog.jcMatchesBuyer : null} />
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          <PhoneCall size={13} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span>Not called recently</span>
        </div>
      )}

      {!logIsNewest && lastCall?.frejunNotes && (
        <p className="line-clamp-2 text-foreground/80">
          <span className="font-medium">FreJun note</span> · {lastCall.frejunNotes}
        </p>
      )}

      {logIsNewest && (
        <p className="line-clamp-2 text-foreground/80">
          <span className="font-medium">{CALL_OUTCOME_LABELS[lastLog.outcome] ?? lastLog.outcome}</span>
          {lastLog.notes ? ` · ${lastLog.notes}` : ''}
        </p>
      )}

      {openFollowUp?.visitAt && (
        <div className="flex items-center gap-2 rounded-xl bg-[#E8EEF8] px-3 py-1.5 text-[#2F4A7A]">
          <Store size={13} className="shrink-0" aria-hidden="true" />
          <span>Store visit {formatCallTime(openFollowUp.visitAt)}</span>
        </div>
      )}
      {openFollowUp?.followUpAt && (
        <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 ${due ? 'bg-[#FAE6E3] font-semibold text-[#86352E]' : 'bg-[#F8EBD5] text-[#6F4A1B]'}`}>
          <CalendarClock size={13} className="shrink-0" aria-hidden="true" />
          <span>Follow-up {due ? 'due' : ''} {formatCallTime(openFollowUp.followUpAt)}{openFollowUp.jcName ? ` · ${openFollowUp.jcName}` : ''}</span>
        </div>
      )}

      {onLogCall && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-10 w-full gap-2 rounded-full border-(--pearl-edge) bg-white font-semibold text-primary shadow-[var(--pearl-shadow)] hover:bg-white"
          onClick={(e) => {
            e.stopPropagation();
            onLogCall();
          }}
        >
          <PhoneCall size={14} aria-hidden="true" />
          Log call
        </Button>
      )}
    </div>
  );
}
