'use client';

import { useState } from 'react';
import { Check, Loader2, Plus, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

import SalesPersonSelect from '@/components/features/checkout/SalesPersonSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useSalesPersonOptions } from '@/hooks/schemes/useSalesPersonOptions';
import { cn } from '@/lib/utils';
import {
  SECTIONS, OTHER_VALUE, OTHER_TEXT_MAX, visibleQuestions, isAnswered, progress,
} from '@/lib/voc/questions';

// Redesign 2026-12-29 (Pearl): soft rose / amber / green score chips; the picked one fills in.
const NPS_TONE = {
  low:  { idle: 'border-[#F1D3CF] bg-[#FDF3F1] text-[#86352E] hover:bg-[#FAE6E3]', active: 'border-[#C4574C] bg-[#C4574C] text-white shadow-[0_8px_18px_-10px_rgba(196,87,76,0.8)]' },
  mid:  { idle: 'border-[#EEDCBC] bg-[#FCF6EC] text-[#6F4A1B] hover:bg-[#F8EBD5]', active: 'border-[#B8894A] bg-[#B8894A] text-white shadow-[0_8px_18px_-10px_rgba(184,137,74,0.8)]' },
  high: { idle: 'border-[#CBE8D5] bg-[#EEF8F1] text-[#145C37] hover:bg-[#E2F3E8]', active: 'border-[#2F8A57] bg-[#2F8A57] text-white shadow-[0_8px_18px_-10px_rgba(47,138,87,0.8)]' },
};
const FIELD = 'h-11 rounded-xl bg-white';
const npsTone = (n) => NPS_TONE[n >= 9 ? 'high' : n >= 7 ? 'mid' : 'low'];
const questionNumber = (q) => q.id.slice(1);
const REFERRALS_MAX = 5;
const MOBILE_RE = /^[6-9]\d{9}$/;

// Scrolls only the app's content area (scrollIntoView would also shift the fixed app shell), stopping below the sticky progress bar.
function scrollToId(id, scrollerId) {
  const target = document.getElementById(id);
  const scroller = document.getElementById(scrollerId);
  if (!target || !scroller) return;
  const stickyHeight = document.getElementById('voc-progress')?.offsetHeight ?? 0;
  const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - stickyHeight - 12;
  scroller.scrollBy({ top, behavior: 'smooth' });
}

function OptionButton({ selected, onClick, children }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex min-h-12 w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-all active:scale-[0.99]',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        selected
          ? 'border-primary bg-[#F6EEEC] text-primary shadow-[0_6px_16px_-12px_rgba(90,65,63,0.7)]'
          : 'border-(--pearl-edge) bg-white text-foreground hover:bg-[#FBF8F6]',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-5 shrink-0 items-center justify-center rounded-full border',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-[#D9CFCC] bg-white',
        )}
      >
        {selected && <Check size={12} strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

function NpsScale({ question, value, onAnswer, labelId }) {
  const scores = Array.from({ length: question.max - question.min + 1 }, (_, i) => question.min + i);
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-labelledby={labelId} className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
        {scores.map((n) => {
          const tone = npsTone(n);
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={value === n}
              onClick={() => onAnswer(n)}
              className={cn(
                'h-12 rounded-xl border text-base font-semibold tabular-nums transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                value === n ? tone.active : tone.idle,
              )}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div className="flex justify-between gap-4 text-xs text-muted-foreground">
        <span>{question.min} · {question.minLabel}</span>
        <span className="text-right">{question.maxLabel} · {question.max}</span>
      </div>
    </div>
  );
}

function QuestionCard({ question, value, otherText, answered, highlighted, hint, onAnswer, onOtherText }) {
  const labelId = `voc-${question.id}-label`;
  return (
    <div
      id={`voc-${question.id}`}
      className={cn(
        'relative scroll-mt-40 flex flex-col gap-3.5 app-card rounded-2xl p-4 sm:p-5 transition-shadow',
        highlighted ? 'ring-2 ring-[#C4574C]/40' : '',
      )}
    >
      <div className="flex gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
            answered ? 'bg-[#E2F3E8] text-[#145C37]' : 'brand-coin',
          )}
        >
          {answered ? <Check size={14} strokeWidth={3} /> : questionNumber(question)}
        </span>
        <p id={labelId} className="pt-1 text-sm font-semibold leading-snug text-foreground sm:text-base">
          <span className="sr-only">Question {questionNumber(question)}: </span>
          {question.text}
        </p>
      </div>
      {hint && <p className="rounded-xl bg-[#E8EEF8] px-3 py-2 text-xs font-medium text-[#2F4A7A] sm:ml-11">{hint}</p>}

      {question.type === 'nps' ? (
        <NpsScale question={question} value={value} onAnswer={onAnswer} labelId={labelId} />
      ) : (
        <div
          role="radiogroup"
          aria-labelledby={labelId}
          className={cn('grid gap-2', question.type === 'rating' ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2')}
        >
          {question.options.map((o) => (
            <OptionButton key={o.value} selected={value === o.value} onClick={() => onAnswer(o.value)}>
              {o.label}
            </OptionButton>
          ))}
        </div>
      )}

      {value === OTHER_VALUE && (
        <Input
          autoFocus
          value={otherText ?? ''}
          onChange={(e) => onOtherText(e.target.value)}
          maxLength={OTHER_TEXT_MAX}
          placeholder="Please specify"
          aria-label={`Other answer for question ${questionNumber(question)}`}
          className={FIELD}
        />
      )}
    </div>
  );
}

/**
 * The Voice of Lucira questionnaire. `initial` = { jc, answers, other_text } (edit, or the Q7 pre-fill);
 * onSubmit receives { jc, answers, other_text } once everything visible is answered.
 */
export default function VocForm({
  storeId, initial = {}, purchasePrefilled = false, submitLabel = 'Submit feedback', isSubmitting = false, onSubmit, header,
  scrollerId = 'main-content',
}) {
  const scrollTo = (id) => scrollToId(id, scrollerId);
  const { salesPersons } = useSalesPersonOptions(storeId);
  const [jcId, setJcId] = useState(initial.jc?.id ?? null);
  const [answers, setAnswers] = useState(initial.answers ?? {});
  const [otherText, setOtherText] = useState(initial.other_text ?? {});
  const [highlight, setHighlight] = useState(null);
  const [referrals, setReferrals] = useState(() => (initial.referrals ?? []).map((r) => ({ name: r.name, mobile: r.mobile })));

  const visible = visibleQuestions(answers);
  const { answered, total, percent } = progress(answers, otherText);
  const done = (q) => isAnswered(q, answers, otherText);
  const sections = SECTIONS
    .map((s) => ({ ...s, questions: visible.filter((q) => q.section === s.id) }))
    .filter((s) => s.questions.length);

  const jcName = salesPersons.find((p) => p.employee_id === jcId)?.employee_name
    ?? (initial.jc?.id === jcId ? initial.jc.name : null);

  const setReferral = (i, field, value) => setReferrals((prev) => prev.map((r, j) => (j === i ? { ...r, [field]: value } : r)));

  const handleSubmit = (event) => {
    event.preventDefault();
    const filledReferrals = referrals
      .map((r) => ({ name: r.name.trim(), mobile: r.mobile.replace(/\D/g, '').slice(-10) }))
      .filter((r) => r.name || r.mobile);
    if (!jcId || !jcName) {
      setHighlight('jc');
      scrollTo('voc-jc');
      return toast.error('Select the Jewelry Consultant.');
    }
    const missing = visible.find((q) => !done(q));
    if (missing) {
      setHighlight(missing.id);
      scrollTo(`voc-${missing.id}`);
      return toast.error(missing.type !== 'nps' && answers[missing.id] === OTHER_VALUE
        ? `Please type the "Other" answer for question ${questionNumber(missing)}.`
        : `Please answer question ${questionNumber(missing)}.`);
    }
    const badReferral = filledReferrals.findIndex((r) => !r.name || !MOBILE_RE.test(r.mobile));
    if (badReferral >= 0) {
      setHighlight('referrals');
      scrollTo('voc-referrals');
      return toast.error(`Referral ${badReferral + 1}: enter a name and a valid 10-digit mobile.`);
    }
    onSubmit({ jc: { id: jcId, name: jcName }, answers, other_text: otherText, referrals: filledReferrals });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div id="voc-progress" className="glass-strong sticky top-2 z-20 rounded-2xl px-4 pt-3 pb-3 md:px-5">
        {header}
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">{answered} of {total} answered</span>
          <span className="rounded-full bg-[#F6EEEC] px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Feedback progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-2 h-2 overflow-hidden rounded-full bg-[#F3EFED]"
        >
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#7A5A57,#5A413F)] transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
        <div className="mt-2.5 -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {sections.map((s) => {
            const complete = s.questions.every(done);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => scrollTo(`voc-section-${s.id}`)}
                className={cn(
                  'relative flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                  complete
                    ? 'bg-[#E2F3E8] text-[#145C37]'
                    : 'bg-white text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)] hover:text-foreground',
                )}
              >
                {complete && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                {s.title}
                <span className="sr-only">{complete ? ' — complete' : ''}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="voc-jc"
        className={cn(
          'scroll-mt-40 flex flex-col gap-2 app-card rounded-2xl p-4 sm:p-5',
          highlight === 'jc' && !jcName ? 'ring-2 ring-[#C4574C]/40' : '',
        )}
      >
        <p className="text-sm font-semibold text-foreground sm:text-base">
          Jewelry Consultant <span className="text-destructive">*</span>
        </p>
        <p className="-mt-1 text-xs text-muted-foreground">Who served this customer today.</p>
        <div className="sm:max-w-sm">
          <SalesPersonSelect companyId={storeId} value={jcId} onChange={setJcId} />
        </div>
      </div>

      {sections.map((s) => (
        <section key={s.id} id={`voc-section-${s.id}`} className="scroll-mt-40 flex flex-col gap-3" aria-label={s.title}>
          <h2 className="app-section-title px-1 pt-2">{s.title}</h2>
          {s.questions.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              value={answers[q.id]}
              otherText={otherText[q.id]}
              answered={done(q)}
              highlighted={highlight === q.id && !done(q)}
              hint={q.id === 'q7' && purchasePrefilled ? "Pre-filled from today's invoices and orders at this store. Change it if needed." : null}
              onAnswer={(value) => setAnswers((prev) => ({ ...prev, [q.id]: value }))}
              onOtherText={(text) => setOtherText((prev) => ({ ...prev, [q.id]: text }))}
            />
          ))}
        </section>
      ))}

      <section
        id="voc-referrals"
        aria-labelledby="voc-referrals-title"
        className={cn(
          'scroll-mt-40 flex flex-col gap-3 app-card rounded-2xl p-4 sm:p-5',
          highlight === 'referrals' ? 'ring-2 ring-[#C4574C]/40' : '',
        )}
      >
        <div className="flex gap-3">
          <span aria-hidden="true" className="brand-coin flex size-8 shrink-0 items-center justify-center rounded-full">
            <UserPlus size={14} />
          </span>
          <div>
            <p id="voc-referrals-title" className="pt-0.5 text-sm font-semibold leading-snug text-foreground sm:text-base">
              Would you like to refer friends or family to Lucira?
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">Optional · up to {REFERRALS_MAX} people</p>
          </div>
        </div>

        {referrals.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <Input
              value={r.name}
              onChange={(e) => setReferral(i, 'name', e.target.value)}
              maxLength={100}
              placeholder="Name"
              aria-label={`Referral ${i + 1} name`}
              className={FIELD}
            />
            <Input
              value={r.mobile}
              onChange={(e) => setReferral(i, 'mobile', e.target.value.replace(/[^\d+ ]/g, ''))}
              inputMode="tel"
              maxLength={14}
              placeholder="10-digit mobile"
              aria-label={`Referral ${i + 1} mobile`}
              className={`${FIELD} order-3 col-span-2 sm:order-0 sm:col-span-1`}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 rounded-xl text-muted-foreground hover:bg-[#FAE6E3] hover:text-[#86352E]"
              onClick={() => setReferrals((prev) => prev.filter((_, j) => j !== i))}
              aria-label={`Remove referral ${i + 1}`}
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        ))}

        {referrals.length < REFERRALS_MAX && (
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-1.5 self-start rounded-xl border-dashed border-(--pearl-edge-warm) bg-white text-primary hover:bg-[#FBF8F6]"
            onClick={() => setReferrals((prev) => [...prev, { name: '', mobile: '' }])}
          >
            <Plus size={16} aria-hidden="true" /> Add referral
          </Button>
        )}
      </section>

      <div className="glass-strong sticky bottom-2 z-20 mt-2 rounded-2xl px-4 py-3 md:px-5">
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-sm text-muted-foreground sm:block">
            {answered === total ? 'All questions answered.' : `${total - answered} question${total - answered === 1 ? '' : 's'} left`}
          </p>
          <Button type="submit" className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)] sm:w-auto sm:min-w-56" disabled={isSubmitting}>
            {isSubmitting ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Saving…</> : submitLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
