'use client';

// Feedback on the POS from the stores: what to change, in which module, why, the store's suggested solution and
// screenshots. Stores see and add their own; head office (super admin) sees every store and replies / sets status.
// Redesign 2026-12-29 (Pearl): UI only — the form is split into three numbered steps with tap tiles for Type and
// Priority, and each card reads as "now / should be / suggested". Data, validation and API calls are unchanged.
import { useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Ban, Bug, CheckCircle2, ChevronDown, CircleDot, Clock, Database, Gauge, ImagePlus, Images, Inbox, Lightbulb, Loader2,
  MessageSquare, MessageSquarePlus, PencilRuler, Plus, RefreshCw, Sparkles, Timer, X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import EmptyState from '@/components/shared/EmptyState';
import { DocumentSearchInput } from '@/components/shared/DocumentListFilters';
import { useNow } from '@/components/features/ticketing/ResponseTimer';
import { selectActiveStoreId, selectActiveStoreName } from '@/store/slices/storeSlice';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import {
  FEEDBACK_MAX_SCREENSHOTS, FEEDBACK_MODULES, FEEDBACK_PRIORITIES, FEEDBACK_SCREENSHOT_TYPES, FEEDBACK_STATUSES, FEEDBACK_TYPES,
} from '@/lib/feedback/constants';
import { feedbackCreateSchema } from '@/validators/feedbackSchema';

async function request(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed: HTTP ${res.status}`);
  return data;
}
const jsonBody = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

const when = (v) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(v));

const DAY = 24 * 60 * 60 * 1000;
/** "today", "1 day", "12 days" since a date. */
const ageText = (v, now) => {
  const days = Math.floor((now - new Date(v).getTime()) / DAY);
  return days <= 0 ? 'today' : `${days} day${days === 1 ? '' : 's'}`;
};
const isClosed = (status) => status === 'done' || status === 'not_planned';
const PRIORITY_STRIPE = { urgent: 'before:bg-[#C4574C]', high: 'before:bg-[#C9A26B]', medium: 'before:bg-[#5C7BB0]', low: 'before:bg-[#D8CCC8]' };
const STATUS_TILES = [
  { key: 'all', label: 'All feedback', icon: Inbox },
  { key: 'open', label: 'Open', icon: CircleDot, tone: 'gold' },
  { key: 'in_progress', label: 'In progress', icon: Timer, tone: 'blue' },
  { key: 'done', label: 'Done', icon: CheckCircle2, tone: 'green' },
  { key: 'not_planned', label: 'Not planned', icon: Ban },
];
const TILE_TONE = {
  gold: 'bg-[#FBF1DC] text-[#7A5524]', blue: 'bg-[#E8EEF8] text-[#2F4A7A]', green: 'bg-[#E2F3E8] text-[#145C37]',
};
const ANY = '__any__';

/** One tile per status with its count — tap to filter (same look as Ticketing). */
function StatusTiles({ counts, value, onChange }) {
  return (
    <div role="tablist" aria-label="Filter by status" className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-5 md:px-0 md:pb-0 [&::-webkit-scrollbar]:hidden">
      {STATUS_TILES.map((t) => {
        const on = value === t.key;
        const Icon = t.icon;
        const n = counts[t.key] ?? 0;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(t.key)}
            className={`flex min-h-[76px] w-[8.5rem] shrink-0 snap-start flex-col justify-between gap-1.5 rounded-2xl p-3 text-left transition-all active:scale-[0.97] md:w-auto ${on
              ? 'bg-primary text-primary-foreground shadow-[0_10px_22px_-12px_rgba(90,65,63,0.85)]'
              : 'bg-white text-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge),0_4px_12px_-10px_rgba(40,30,28,0.3)] hover:-translate-y-0.5'}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className={`flex size-6 items-center justify-center rounded-full ${on ? 'bg-white/20 text-white' : TILE_TONE[t.tone] ?? 'bg-[#F6EEEC] text-primary'}`}>
                <Icon size={12} aria-hidden="true" />
              </span>
              <span className={`text-lg font-semibold leading-none tabular-nums ${!on && !n ? 'text-muted-foreground/50' : ''}`}>{n}</span>
            </span>
            <span className={`text-[11px] font-semibold leading-tight ${on ? 'text-white/90' : 'text-muted-foreground'}`}>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function QuickSelect({ label, value, onChange, options, allLabel }) {
  return (
    <Select value={value || ANY} onValueChange={(v) => onChange(v === ANY ? '' : v)}>
      <SelectTrigger className="h-11 w-full rounded-xl bg-white md:w-48" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-72">
        <SelectItem value={ANY}>{allLabel}</SelectItem>
        {options.map(([v, l, n]) => <SelectItem key={v} value={v}>{l}{n != null ? ` · ${n}` : ''}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const STATUS_TONE = {
  open: 'bg-[#F8EBD5] text-[#6F4A1B]',
  in_progress: 'bg-[#E8EEF8] text-[#2F4A7A]',
  done: 'bg-[#E2F3E8] text-[#145C37]',
  not_planned: 'bg-[#F3EFED] text-[#6B5B58]',
};
const PRIORITY_TONE = {
  urgent: 'bg-[#FAE6E3] text-[#86352E]',
  high: 'bg-[#F8EBD5] text-[#6F4A1B]',
  medium: 'bg-[#E8EEF8] text-[#2F4A7A]',
  low: 'bg-[#F3EFED] text-[#6B5B58]',
};
const PRIORITY_DOT = { urgent: 'bg-[#C4574C]', high: 'bg-[#C9A26B]', medium: 'bg-[#5C7BB0]', low: 'bg-[#B5A6A2]' };
const TYPE_ICON = { bug: Bug, data: Database, change: PencilRuler, feature: Sparkles, speed: Gauge };

const FIELD = 'h-11 w-full rounded-xl bg-white';
const AREA = 'min-h-24 rounded-xl bg-white';
const PEARL_BTN = 'rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]';

const EMPTY = {
  module: '', type: '', priority: '', title: '', reference: '', current: '', expected: '', solution: '', impact: '', contact: '', screenshots: [],
};
// What the footer counts as "filled" (the schema still decides what is valid).
const REQUIRED_TEXT = ['module', 'type', 'priority', 'title', 'reference', 'current', 'expected', 'solution', 'impact', 'contact'];

function Field({ label, hint, htmlFor, labelId, children, className = '' }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      {htmlFor ? (
        <Label htmlFor={htmlFor} className="text-sm font-semibold">
          {label} <span className="text-destructive">*</span>
        </Label>
      ) : (
        <span id={labelId} className="text-sm font-semibold leading-none">
          {label} <span className="text-destructive">*</span>
        </span>
      )}
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function PickOne({ id, value, onChange, placeholder, options }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className={`${FIELD} data-[size=default]:h-11`}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/** A pearl answer tile, used as one option of a radio group. */
function Tile({ selected, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm transition-all active:scale-[0.98] ${selected
        ? 'border-primary bg-[#F6EEEC] font-semibold text-primary shadow-[0_6px_16px_-12px_rgba(90,65,63,0.7)]'
        : 'border-(--pearl-edge) bg-white text-foreground hover:bg-[#FBF8F6]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function Step({ n, title, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-white/70 p-4 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <div className="flex items-center gap-2.5">
        <span className="brand-coin flex size-7 items-center justify-center rounded-full text-xs font-semibold" aria-hidden="true">{n}</span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      {children}
    </section>
  );
}

/** The new-feedback form: every field and at least one screenshot are required. */
function NewFeedbackDialog({ open, onOpenChange, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e?.target ? e.target.value : e }));

  const upload = async (files) => {
    const list = [...files].slice(0, FEEDBACK_MAX_SCREENSHOTS - form.screenshots.length);
    if (!list.length) return;
    setUploading(true);
    try {
      for (const file of list) {
        if (!FEEDBACK_SCREENSHOT_TYPES.includes(file.type)) {
          toast.error(`${file.name}: only JPG or PNG screenshots`);
          continue;
        }
        const fd = new FormData();
        fd.append('file', file);
        const saved = await request('/api/ticketing/files', { method: 'POST', body: fd });
        setForm((f) => ({ ...f, screenshots: [...f.screenshots, { id: saved.id, file_name: saved.file_name, type: saved.type }] }));
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: (payload) => request('/api/feedback', jsonBody('POST', payload)),
    onSuccess: () => {
      toast.success('Feedback sent to head office');
      setForm(EMPTY);
      onSaved();
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message),
  });

  const submit = () => {
    const parsed = feedbackCreateSchema.safeParse(form);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? 'Fill in every field');
    save.mutate(parsed.data);
  };

  const total = REQUIRED_TEXT.length + 1;
  const filled = REQUIRED_TEXT.filter((k) => String(form[k]).trim()).length + (form.screenshots.length > 0 ? 1 : 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogHeader className="gap-1 border-b border-(--pearl-edge) px-5 pt-5 pb-4 text-left">
          <div className="flex items-center gap-3">
            <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
              <MessageSquarePlus size={18} />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-lg">New feedback</DialogTitle>
              <DialogDescription className="text-xs">
                Tell head office what needs to change in the POS. Every field is required, with at least one screenshot.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex flex-col gap-3 overflow-y-auto bg-[#FBF8F6]/60 px-4 py-4 sm:px-5">
          <Step n={1} title="What is it about?">
            <Field label="Module" htmlFor="fb-module">
              <PickOne id="fb-module" value={form.module} onChange={set('module')} placeholder="Which part of the POS?" options={FEEDBACK_MODULES.map((m) => [m, m])} />
            </Field>
            <Field label="Type" labelId="fb-type-label">
              <div role="radiogroup" aria-labelledby="fb-type-label" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(FEEDBACK_TYPES).map(([k, label]) => {
                  const Icon = TYPE_ICON[k] ?? Lightbulb;
                  return (
                    <Tile key={k} selected={form.type === k} onClick={() => set('type')(k)}>
                      <Icon size={16} className="shrink-0 opacity-70" aria-hidden="true" />
                      <span className="min-w-0">{label}</span>
                    </Tile>
                  );
                })}
              </div>
            </Field>
            <Field label="Priority" labelId="fb-priority-label">
              <div role="radiogroup" aria-labelledby="fb-priority-label" className="grid grid-cols-2 gap-2">
                {Object.entries(FEEDBACK_PRIORITIES).map(([k, label]) => {
                  const [name, detail] = label.split(':');
                  return (
                    <Tile key={k} selected={form.priority === k} onClick={() => set('priority')(k)} className="items-start">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-full ${PRIORITY_DOT[k]}`} aria-hidden="true" />
                      <span className="flex min-w-0 flex-col">
                        <span>{name}</span>
                        {detail && <span className="text-xs font-normal text-muted-foreground">{detail.trim()}</span>}
                      </span>
                    </Tile>
                  );
                })}
              </div>
            </Field>
          </Step>

          <Step n={2} title="Describe it">
            <Field label="Title" htmlFor="fb-title" hint="One line, e.g. “Quote shows karat as metal weight”">
              <Input id="fb-title" className={FIELD} maxLength={120} value={form.title} onChange={set('title')} />
            </Field>
            <Field label="Where it happened" htmlFor="fb-ref" hint="Ticket / order / invoice number, or the page name">
              <Input id="fb-ref" className={FIELD} maxLength={200} value={form.reference} onChange={set('reference')} placeholder="e.g. BO1-26-0006-1, Download quote" />
            </Field>
            <Field label="What is happening now" htmlFor="fb-current">
              <Textarea id="fb-current" className={AREA} rows={3} maxLength={2000} value={form.current} onChange={set('current')} placeholder="What you see today, step by step" />
            </Field>
            <Field label="What should change" htmlFor="fb-expected">
              <Textarea id="fb-expected" className={AREA} rows={3} maxLength={2000} value={form.expected} onChange={set('expected')} placeholder="What it should show or do instead" />
            </Field>
            <Field label="Suggested solution" htmlFor="fb-solution">
              <Textarea id="fb-solution" className={AREA} rows={3} maxLength={2000} value={form.solution} onChange={set('solution')} placeholder="How you would like it to work" />
            </Field>
          </Step>

          <Step n={3} title="Proof and contact">
            <Field label={`Screenshots (1 to ${FEEDBACK_MAX_SCREENSHOTS})`} htmlFor="fb-shots">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {form.screenshots.map((s) => (
                  <div key={s.id} className="relative aspect-square overflow-hidden rounded-xl bg-white shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/ticketing/files/${s.id}`} alt={s.file_name} className="size-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove ${s.file_name}`}
                      className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-white/90 text-foreground shadow-[0_2px_8px_-2px_rgba(40,30,28,0.35)]"
                      onClick={() => setForm((f) => ({ ...f, screenshots: f.screenshots.filter((x) => x.id !== s.id) }))}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                ))}
                {form.screenshots.length < FEEDBACK_MAX_SCREENSHOTS && (
                  <label
                    htmlFor="fb-shots"
                    className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/25 bg-[#F6EEEC]/50 px-1 text-center text-[11px] font-medium text-primary transition-colors hover:border-primary/50 hover:bg-[#F6EEEC]"
                  >
                    {uploading ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <ImagePlus size={20} aria-hidden="true" />}
                    {uploading ? 'Uploading' : 'Add screenshot'}
                    {!uploading && <span className="text-[10px] font-normal text-muted-foreground">JPG or PNG</span>}
                  </label>
                )}
              </div>
              <input id="fb-shots" type="file" accept="image/jpeg,image/png" multiple className="hidden" onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Impact" htmlFor="fb-impact" hint="Who it affects and how often">
                <Input id="fb-impact" className={FIELD} maxLength={500} value={form.impact} onChange={set('impact')} placeholder="e.g. every quote, 5 customers this week" />
              </Field>
              <Field label="Contact person" htmlFor="fb-contact" hint="Who head office can call about it">
                <Input id="fb-contact" className={FIELD} maxLength={120} value={form.contact} onChange={set('contact')} placeholder="Name and mobile" />
              </Field>
            </div>
          </Step>
        </div>

        <div className="flex flex-col gap-3 border-t border-(--pearl-edge) bg-white/90 px-5 py-3.5 backdrop-blur sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <p className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{filled} of {total}</span> filled
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#F3EFED]" aria-hidden="true">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#7A5A57,#5A413F)] transition-all" style={{ width: `${(filled / total) * 100}%` }} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className={`h-11 flex-1 sm:flex-none ${PEARL_BTN}`} onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="button" className="h-11 flex-1 rounded-xl font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:flex-none" disabled={save.isPending || uploading} onClick={submit}>
              {save.isPending ? 'Sending…' : 'Send feedback'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Head office: set the status and reply to the store. */
function ReplyBox({ item, onSaved }) {
  const [status, setStatus] = useState(item.status);
  const [reply, setReply] = useState('');
  const save = useMutation({
    mutationFn: () => request(`/api/feedback/${item.id}`, jsonBody('PATCH', { status, reply })),
    onSuccess: () => {
      toast.success('Feedback updated');
      setReply('');
      onSaved();
    },
    onError: (err) => toast.error(err.message),
  });
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] p-4 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6F4A1B]">Head office reply</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="sm:w-48">
          <PickOne id={`st-${item.id}`} value={status} onChange={setStatus} placeholder="Status" options={Object.entries(FEEDBACK_STATUSES)} />
        </div>
        <Textarea rows={2} className="flex-1 rounded-xl bg-white" maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply to the store (optional)" />
      </div>
      <div>
        {/* Nothing to save until the status changes or a reply is written (a blank history entry helps no one). */}
        <Button type="button" className="h-10 rounded-xl px-5 font-semibold" disabled={save.isPending || (status === item.status && !reply.trim())} onClick={() => save.mutate()}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  );
}

function Chip({ className, children }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${className}`}>{children}</span>;
}

function Fact({ label, value }) {
  return (
    <div className="min-w-0 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-wrap wrap-break-word text-sm text-foreground">{value}</dd>
    </div>
  );
}

function Story({ label, value, tone }) {
  return (
    <div className={`rounded-xl px-3.5 py-3 ${tone}`}>
      <dt className="text-[10px] font-semibold uppercase tracking-wide opacity-80">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap wrap-break-word text-sm text-foreground">{value}</dd>
    </div>
  );
}

function FeedbackCard({ item, showStore, isSuperAdmin, onSaved, now }) {
  const [open, setOpen] = useState(false);
  const TypeIcon = TYPE_ICON[item.type] ?? Lightbulb;
  const replyCount = item.replies?.length ?? 0;
  const lastReply = replyCount ? [...item.replies].sort((a, b) => new Date(b.at) - new Date(a.at))[0] : null;
  return (
    <div className={`app-card relative overflow-hidden rounded-2xl transition-shadow before:absolute before:inset-y-0 before:left-0 before:w-1 ${PRIORITY_STRIPE[item.priority] ?? ''} ${open ? 'shadow-[var(--pearl-shadow-hover)]' : ''}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 p-4 pl-5 text-left" aria-expanded={open}>
        <span className="brand-coin mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
          <TypeIcon size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-foreground">{item.title}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Chip className={STATUS_TONE[item.status]}>{FEEDBACK_STATUSES[item.status]}</Chip>
            <Chip className={PRIORITY_TONE[item.priority]}>
              <span className={`size-1.5 rounded-full ${PRIORITY_DOT[item.priority]}`} aria-hidden="true" />
              {FEEDBACK_PRIORITIES[item.priority]?.split(':')[0]}
            </Chip>
            <Chip className="bg-[#F6EEEC] text-primary">{item.module}</Chip>
            <span className="text-xs text-muted-foreground">{FEEDBACK_TYPES[item.type]}</span>
          </div>
          {!open && item.expected && (
            <p className="mt-1.5 line-clamp-1 text-sm text-foreground/75"><span className="font-medium text-[#145C37]">Should: </span>{item.expected}</p>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            {showStore && item.store?.name ? <><span className="font-medium text-foreground">{item.store.name}</span> · </> : ''}
            {item.submitted_by} · {when(item.submitted_at)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className={`inline-flex items-center gap-1 ${!isClosed(item.status) && (now - new Date(item.submitted_at).getTime()) > 7 * DAY ? 'font-semibold text-[#86352E]' : ''}`}>
              <Clock size={12} aria-hidden="true" />
              {isClosed(item.status) ? `Raised ${ageText(item.submitted_at, now)} ago` : `Open for ${ageText(item.submitted_at, now)}`}
            </span>
            <span className={`inline-flex items-center gap-1 ${lastReply ? '' : 'font-semibold text-[#7A5524]'}`}>
              <MessageSquare size={12} aria-hidden="true" />
              {lastReply ? `${replyCount} repl${replyCount === 1 ? 'y' : 'ies'} · last ${ageText(lastReply.at, now) === 'today' ? 'today' : `${ageText(lastReply.at, now)} ago`}` : 'No reply from head office yet'}
            </span>
            {item.screenshots.length > 0 && (
              <span className="inline-flex items-center gap-1"><Images size={12} aria-hidden="true" />{item.screenshots.length} screenshot{item.screenshots.length === 1 ? '' : 's'}</span>
            )}
          </div>
        </div>
        <span className={`mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#F3EFED] text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true">
          <ChevronDown size={16} />
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-3 border-t border-(--pearl-edge) p-4 text-sm">
          <dl className="grid gap-2 sm:grid-cols-3">
            <Fact label="Where it happened" value={item.reference} />
            <Fact label="Impact" value={item.impact} />
            <Fact label="Contact person" value={item.contact} />
          </dl>
          <dl className="grid gap-2 lg:grid-cols-3">
            <Story label="What is happening now" value={item.current} tone="bg-[#FDF3F1] text-[#86352E] shadow-[inset_0_0_0_1px_#F2D3CE]" />
            <Story label="What should change" value={item.expected} tone="bg-[#EEF8F1] text-[#145C37] shadow-[inset_0_0_0_1px_#CBE8D5]" />
            <Story label="Suggested solution" value={item.solution} tone="bg-[#FCF6EC] text-[#6F4A1B] shadow-[inset_0_0_0_1px_#EEDCBC]" />
          </dl>
          {item.screenshots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {item.screenshots.map((s) => (
                <a key={s.id} href={s.url} target="_blank" rel="noreferrer" className="size-24 overflow-hidden rounded-xl shadow-[inset_0_0_0_1px_var(--pearl-edge)] transition-transform hover:scale-[1.03]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.url} alt={s.file_name} className="size-full object-cover" />
                </a>
              ))}
            </div>
          )}
          {item.replies?.length > 0 && (
            <ul className="relative flex flex-col gap-2 pl-5 before:absolute before:top-2 before:bottom-2 before:left-1.75 before:w-0.5 before:rounded-full before:bg-primary/15">
              {item.replies.map((r, i) => (
                <li key={i} className="relative rounded-xl bg-white p-3 text-xs shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                  <span className="absolute top-3.5 -left-4.5 size-2.5 rounded-full bg-primary ring-4 ring-[#F6EEEC]" aria-hidden="true" />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip className={STATUS_TONE[r.status] ?? STATUS_TONE.not_planned}>{FEEDBACK_STATUSES[r.status]}</Chip>
                    <span className="text-muted-foreground">{r.by} · {when(r.at)}</span>
                  </div>
                  {r.reply && <p className="mt-1.5 whitespace-pre-wrap text-sm text-foreground">{r.reply}</p>}
                </li>
              ))}
            </ul>
          )}
          {isSuperAdmin && <ReplyBox item={item} onSaved={onSaved} />}
        </div>
      )}
    </div>
  );
}

export default function FeedbackPage() {
  const activeStoreId = useSelector(selectActiveStoreId);
  const activeStoreName = useSelector(selectActiveStoreName);
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [storeFilter, setStoreFilter] = useState('');
  const now = useNow(60 * 1000);

  const enabled = isSuperAdmin || !!activeStoreId;
  const query = useQuery({
    queryKey: ['store-feedback', status, isSuperAdmin ? 'all' : activeStoreId],
    queryFn: () => request(`/api/feedback?limit=100${status ? `&status=${status}` : ''}`),
    enabled,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['store-feedback'] });
  const counts = query.data?.counts ?? {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const loaded = useMemo(() => query.data?.rows ?? [], [query.data]);
  // Quick filters work on the feedback loaded for the chosen status; each option shows how many it would leave.
  const tally = (pick) => Object.entries(loaded.reduce((acc, it) => { const k = pick(it); if (k) acc[k] = (acc[k] ?? 0) + 1; return acc; }, {}));
  const moduleOptions = tally((it) => it.module).sort((a, b) => b[1] - a[1]).map(([m, n]) => [m, m, n]);
  const priorityOptions = Object.entries(FEEDBACK_PRIORITIES).map(([k, l]) => [k, l.split(':')[0], loaded.filter((it) => it.priority === k).length]).filter((o) => o[2]);
  const storeOptions = tally((it) => it.store?.name).sort((a, b) => a[0].localeCompare(b[0])).map(([n, c]) => [n, n, c]);
  const q = search.trim().toLowerCase();
  const rows = loaded.filter((it) => (!moduleFilter || it.module === moduleFilter)
    && (!priorityFilter || it.priority === priorityFilter)
    && (!storeFilter || it.store?.name === storeFilter)
    && (!q || [it.title, it.reference, it.current, it.expected, it.solution, it.module, it.submitted_by, it.store?.name]
      .some((v) => String(v ?? '').toLowerCase().includes(q))));
  const narrowed = !!(q || moduleFilter || priorityFilter || storeFilter);
  const clearQuick = () => { setSearch(''); setModuleFilter(''); setPriorityFilter(''); setStoreFilter(''); };
  const urgentOpen = loaded.filter((it) => it.priority === 'urgent' && !isClosed(it.status)).length;
  const awaitingReply = loaded.filter((it) => !isClosed(it.status) && !(it.replies?.length)).length;

  if (!enabled) {
    return (
      <div className="p-4 md:p-6">
        <EmptyState icon={MessageSquarePlus} title="Switch to a store to send or see feedback." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4 pb-8 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="app-icon-badge size-10 shrink-0" aria-hidden="true">
            <MessageSquarePlus size={16} />
          </span>
          <div>
            <h1 className="app-section-title">Feedback</h1>
            <p className="text-xs text-muted-foreground">
              Changes the stores need in the POS · {isSuperAdmin ? 'all stores' : activeStoreName}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="icon" className={`size-11 shrink-0 ${PEARL_BTN}`} onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Refresh">
            <RefreshCw size={16} className={query.isFetching ? 'animate-spin' : ''} aria-hidden="true" />
          </Button>
          {activeStoreId && (
            <Button type="button" className="h-11 flex-1 gap-1.5 rounded-xl font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:flex-none" onClick={() => setCreating(true)}>
              <Plus size={16} aria-hidden="true" /> New feedback
            </Button>
          )}
        </div>
      </div>

      <StatusTiles counts={{ ...counts, all }} value={status || 'all'} onChange={(k) => setStatus(k === 'all' ? '' : k)} />

      {(urgentOpen > 0 || awaitingReply > 0) && (
        <div className="flex flex-wrap gap-2 text-xs">
          {urgentOpen > 0 && (
            <button type="button" onClick={() => setPriorityFilter('urgent')} className="inline-flex items-center gap-1.5 rounded-full bg-[#FAE6E3] px-3 py-1.5 font-semibold text-[#86352E]">
              <span className="size-1.5 rounded-full bg-[#C4574C]" aria-hidden="true" /> {urgentOpen} urgent still open
            </button>
          )}
          {awaitingReply > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FBF1DC] px-3 py-1.5 font-semibold text-[#7A5524]">
              <MessageSquare size={12} aria-hidden="true" /> {awaitingReply} waiting for a head office reply
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <DocumentSearchInput
          className="md:max-w-sm md:flex-1"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch('')}
          placeholder="Search title, page, store, person…"
          label="Search feedback"
        />
        <div className="grid grid-cols-2 gap-2 md:flex">
          <QuickSelect label="Module" value={moduleFilter} onChange={setModuleFilter} options={moduleOptions} allLabel="All modules" />
          <QuickSelect label="Priority" value={priorityFilter} onChange={setPriorityFilter} options={priorityOptions} allLabel="All priorities" />
          {isSuperAdmin && storeOptions.length > 1 && (
            <QuickSelect label="Store" value={storeFilter} onChange={setStoreFilter} options={storeOptions} allLabel="All stores" />
          )}
        </div>
        <div className="flex items-center gap-2 md:ml-auto">
          {narrowed && (
            <button type="button" onClick={clearQuick} className="h-9 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-white/70 hover:text-foreground">Clear</button>
          )}
          <span className="text-xs text-muted-foreground tabular-nums">{rows.length}{narrowed ? ` of ${loaded.length}` : ''} shown</span>
        </div>
      </div>

      {query.isLoading && (
        <div className="flex flex-col gap-3" aria-label="Loading feedback">
          {[0, 1, 2].map((i) => (
            <div key={i} className="app-card flex items-start gap-3 rounded-2xl p-4">
              <div className="size-10 shrink-0 animate-pulse rounded-full bg-[#F3EFED]" />
              <div className="flex flex-1 flex-col gap-2">
                <div className="h-4 w-2/3 animate-pulse rounded bg-[#F3EFED]" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-[#F3EFED]" />
              </div>
            </div>
          ))}
        </div>
      )}
      {query.isError && <div className="rounded-xl bg-[#FAE6E3] px-3.5 py-3 text-sm text-[#86352E]">{query.error.message}</div>}
      {!query.isLoading && !query.isError && rows.length === 0 && (
        <EmptyState
          icon={MessageSquarePlus}
          title={narrowed ? 'No feedback matches these filters.' : 'No feedback here yet.'}
          description={!narrowed && activeStoreId ? 'Spotted something to fix in the POS? Send it to head office with New feedback.' : undefined}
        />
      )}
      <div className="flex flex-col gap-3">
        {rows.map((item) => (
          <FeedbackCard key={item.id} item={item} showStore={isSuperAdmin} isSuperAdmin={isSuperAdmin} onSaved={refresh} now={now} />
        ))}
      </div>

      <NewFeedbackDialog open={creating} onOpenChange={setCreating} onSaved={refresh} />
    </div>
  );
}
