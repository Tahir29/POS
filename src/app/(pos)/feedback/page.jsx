'use client';

// Feedback on the POS from the stores: what to change, in which module, why, the store's suggested solution and
// screenshots. Stores see and add their own; head office (super admin) sees every store and replies / sets status.
// Redesign 2026-12-29 (Pearl): UI only — the form is split into three numbered steps with tap tiles for Type and
// Priority, and each card reads as "now / should be / suggested". Data, validation and API calls are unchanged.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Bug, ChevronDown, Database, Gauge, ImagePlus, Lightbulb, Loader2, MessageSquarePlus, PencilRuler, Plus, RefreshCw,
  Sparkles, X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import PillTabs from '@/components/shared/PillTabs';
import EmptyState from '@/components/shared/EmptyState';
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

function FeedbackCard({ item, showStore, isSuperAdmin, onSaved }) {
  const [open, setOpen] = useState(false);
  const TypeIcon = TYPE_ICON[item.type] ?? Lightbulb;
  return (
    <div className={`app-card overflow-hidden rounded-2xl transition-shadow ${open ? 'shadow-[var(--pearl-shadow-hover)]' : ''}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-start gap-3 p-4 text-left" aria-expanded={open}>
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
          <p className="mt-1.5 text-xs text-muted-foreground">
            {showStore && item.store?.name ? <><span className="font-medium text-foreground">{item.store.name}</span> · </> : ''}
            {item.submitted_by} · {when(item.submitted_at)}
          </p>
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

  const enabled = isSuperAdmin || !!activeStoreId;
  const query = useQuery({
    queryKey: ['store-feedback', status, isSuperAdmin ? 'all' : activeStoreId],
    queryFn: () => request(`/api/feedback?limit=100${status ? `&status=${status}` : ''}`),
    enabled,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['store-feedback'] });
  const counts = query.data?.counts ?? {};
  const all = Object.values(counts).reduce((a, b) => a + b, 0);

  if (!enabled) {
    return (
      <div className="p-4 md:p-6">
        <EmptyState icon={MessageSquarePlus} title="Switch to a store to send or see feedback." />
      </div>
    );
  }

  // The status filter as the POS's segmented tabs; 'all' stands in for the empty status the query uses.
  const statusTabs = [['all', 'All', all], ...Object.entries(FEEDBACK_STATUSES).map(([k, l]) => [k, l, counts[k] ?? 0])].map(([key, label, n]) => ({
    key,
    label: (
      <>
        {label}
        <span className="rounded-full bg-[#F3EFED] px-1.5 text-[10px] font-semibold tabular-nums text-[#6B5B58]">{n}</span>
      </>
    ),
  }));

  return (
    <div className="flex flex-col gap-4 p-4 pb-8 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="brand-coin hidden size-11 shrink-0 items-center justify-center rounded-full sm:flex" aria-hidden="true">
            <MessageSquarePlus size={19} />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Feedback</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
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

      <div className="glass-strong rounded-2xl p-1.5 sm:w-fit" aria-label="Filter by status">
        <PillTabs tabs={statusTabs} value={status || 'all'} onChange={(k) => setStatus(k === 'all' ? '' : k)} scrollable />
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
      {!query.isLoading && !query.isError && (query.data?.rows ?? []).length === 0 && (
        <EmptyState
          icon={MessageSquarePlus}
          title="No feedback here yet."
          description={activeStoreId ? 'Spotted something to fix in the POS? Send it to head office with New feedback.' : undefined}
        />
      )}
      <div className="flex flex-col gap-3">
        {(query.data?.rows ?? []).map((item) => (
          <FeedbackCard key={item.id} item={item} showStore={isSuperAdmin} isSuperAdmin={isSuperAdmin} onSaved={refresh} />
        ))}
      </div>

      <NewFeedbackDialog open={creating} onOpenChange={setCreating} onSaved={refresh} />
    </div>
  );
}
