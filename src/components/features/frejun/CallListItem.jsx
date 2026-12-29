'use client';

import { Clock, MessageSquareText, Store, User } from 'lucide-react';
import PhoneLink from '@/components/shared/PhoneLink';
import CallAudioPlayer from './CallAudioPlayer';
import { CallStatusBadge, CallTypeBadge, resolveAgentInfo, formatCallDuration } from './CallDetailSheet';
import { formatDateTime } from '@/lib/dateUtils';
import { CustomerCard, CardHeader } from '@/components/features/buyers/buyersUi';

// Redesign 2026-12-29 (Pearl): same card as Buyers / Non-Buyers — who was called, then the
// agent and store, the purpose, and a foot band with the recording and the call result.
export default function CallListItem({ call, onSelect }) {
  const name = call.candidate_name?.trim();
  const agent = resolveAgentInfo(call);
  const purpose = [call.call_reason, call.call_outcome].filter(Boolean).join(' · ');

  return (
    <CustomerCard
      onSelect={onSelect}
      footer={(
        <div className="flex min-h-9 items-center justify-between gap-2">
          {call.recording_url
            ? <CallAudioPlayer src={call.recording_url} compact />
            : <span className="text-xs text-muted-foreground">No recording</span>}
          <CallStatusBadge status={call.status} />
        </div>
      )}
    >
      <CardHeader
        name={name || 'Unknown lead'}
        sub={call.candidate_number ? <PhoneLink phone={call.candidate_number} /> : 'No number'}
        aside={<CallTypeBadge type={call.call_type} />}
      />

      <div className="flex flex-col gap-1.5 text-[13px] text-muted-foreground">
        <div className="flex items-start gap-2">
          <User size={13} className="mt-0.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span className="min-w-0 wrap-break-word">{agent.agentName}</span>
        </div>

        {agent.storeName && (
          <div className="flex items-start gap-2">
            <Store size={13} className="mt-0.5 shrink-0 text-muted-foreground/70" aria-hidden="true" />
            <span className="min-w-0 wrap-break-word">{agent.storeName}</span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Clock size={13} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span>
            {formatDateTime(call.call_start_time) || '—'}
            <span className="ml-1.5 rounded-full bg-[#F3EFED] px-1.5 py-px text-[11px] font-semibold tabular-nums text-[#6B5B58]">
              {formatCallDuration(call.call_duration)}
            </span>
          </span>
        </div>
      </div>

      {purpose && (
        <div className="flex items-start gap-2 rounded-xl bg-[#E8EEF8] px-3 py-2 text-xs font-medium text-[#2F4A7A]">
          <MessageSquareText size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 wrap-break-word">{purpose}</span>
        </div>
      )}
    </CustomerCard>
  );
}
