'use client';

import { ExternalLink, PhoneIncoming, PhoneOutgoing } from 'lucide-react';
import BottomSheet from '@/components/shared/BottomSheet';
import PhoneLink from '@/components/shared/PhoneLink';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import CallAudioPlayer from './CallAudioPlayer';
import CallNotePanel from './CallNotePanel';
import { callStatusTone, formatCallDuration, isIncomingCall, resolveAgentInfo } from '@/lib/frejun/agentInfo';
import { formatDateTime } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';

export { callStatusTone, formatCallDuration, resolveAgentInfo };

// Redesign 2026-12-29 (Pearl): soft tints for call status, cocoa chip for direction, and the
// sheet as a summary card + white section cards.
const TONE = {
  done: 'bg-[#E2F3E8] text-[#145C37]',
  active: 'bg-[#F8EBD5] text-[#6F4A1B]',
  error: 'bg-[#FAE6E3] text-[#86352E]',
  neutral: 'bg-[#F3EFED] text-[#6B5B58]',
};

export function CallStatusBadge({ status, size = 'sm' }) {
  if (!status) return null;
  return (
    <Badge
      className={cn(
        'h-auto rounded-full border-0 font-semibold capitalize',
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs',
        TONE[callStatusTone(status)],
      )}
    >
      {String(status).replace(/[-_]/g, ' ')}
    </Badge>
  );
}

export function CallTypeBadge({ type }) {
  const isIncoming = isIncomingCall(type);
  const Icon = isIncoming ? PhoneIncoming : PhoneOutgoing;
  return (
    <Badge variant="outline" className="h-auto gap-1 rounded-full border-0 bg-[#F6EEEC] px-2 py-0.5 text-[11px] font-semibold capitalize text-primary">
      <Icon aria-hidden="true" />
      {isIncoming ? 'Incoming' : 'Outgoing'}
    </Badge>
  );
}

export function CallTagBadge({ tags }) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      {tags.map((t) => (
        <Badge key={t.id || t.name} variant="secondary" className="h-auto max-w-full whitespace-normal break-words rounded-full bg-[#E8EEF8] px-2 py-0.5 text-[11px] font-semibold text-[#2F4A7A]">
          {t.name?.trim()}
        </Badge>
      ))}
    </div>
  );
}

function Row({ label, value }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-foreground">{value}</span>
    </div>
  );
}

function Fact({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-xl bg-white/80 px-2.5 py-2 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.25)]">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-xs font-semibold text-foreground wrap-break-word">{value || '—'}</span>
    </div>
  );
}

function initialsOf(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function Section({ title, children }) {
  return (
    <section className="app-card flex flex-col gap-2.5 rounded-2xl p-4">
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</span>
      {children}
    </section>
  );
}

export default function CallDetailSheet({ call, isOpen, onClose }) {
  const agent = call ? resolveAgentInfo(call) : null;
  const name = call?.candidate_name?.trim();

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Call" maxWidth="max-w-lg">
      {call && (
        <div className="flex flex-col gap-3 text-sm">
          <div className="rates-card flex flex-col gap-3 rounded-2xl p-4">
            <div className="flex items-start gap-3">
              <span className="brand-coin flex size-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
                {initialsOf(name || 'Unknown lead')}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-foreground">{name || 'Unknown lead'}</p>
                {call.candidate_number && <PhoneLink phone={call.candidate_number} className="text-sm text-muted-foreground" />}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CallStatusBadge status={call.status} size="md" />
              <CallTypeBadge type={call.call_type} />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Fact label="Started" value={formatDateTime(call.call_start_time)} />
              <Fact label="Ended" value={formatDateTime(call.call_end_time)} />
              <Fact label="Talk time" value={formatCallDuration(call.call_duration)} />
            </div>
          </div>

          {call.recording_url && (
            <Section title="Recording">
              <CallAudioPlayer src={call.recording_url} />
            </Section>
          )}

          <Section title="Store & agent">
            <Row label="Agent" value={agent.agentName} />
            <Row label="Store" value={agent.storeName} />
            <Row label="Agent email" value={call.recruiter} />
            <Row label="Agent phone" value={call.creator_number ? <PhoneLink phone={call.creator_number} /> : null} />
            <Row label="Virtual number" value={call.virtual_number} />
            {Array.isArray(call.tags) && call.tags.length > 0 && (
              <div className="flex justify-between gap-4">
                <span className="shrink-0 text-muted-foreground">Tags</span>
                <div className="flex justify-end"><CallTagBadge tags={call.tags} /></div>
              </div>
            )}
          </Section>

          {(call.call_reason || call.call_outcome) && (
            <Section title="Purpose & outcome">
              <Row label="Reason" value={call.call_reason} />
              <Row label="Outcome" value={call.call_outcome} />
            </Section>
          )}

          {call.recruiter_notes && (
            <Section title="Notes">
              <p className="whitespace-pre-wrap text-foreground/80">{call.recruiter_notes}</p>
            </Section>
          )}

          <Section title="Add note (saved in POS & FreJun)">
            <CallNotePanel key={call.call_id} call={call} onSaved={onClose} />
          </Section>

          {(call.ai_insights || call.call_transcript) && (
            <Section title="AI insights & transcript">
              {call.ai_insights && <p className="leading-relaxed text-foreground/80">{call.ai_insights}</p>}
              {call.call_transcript && (
                <div className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl bg-[#FBF8F6] p-3 text-xs text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                  {call.call_transcript}
                </div>
              )}
            </Section>
          )}

          <Section title="Reference">
            <Row label="Call ID" value={call.call_id || call.id} />
            <Row label="Cost" value={call.cost != null ? `₹${call.cost}` : null} />
          </Section>

          {call.link && (
            <Button asChild variant="outline" className="h-11 w-full gap-2 rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white">
              <a href={call.link} target="_blank" rel="noopener noreferrer">
                <ExternalLink size={14} aria-hidden="true" />
                Open in FreJun
              </a>
            </Button>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
