'use client';

// The loss of sale form. Store, date, customer and mobile are filled in by the POS and shown read-only; staff
// pick the Jewelry Consultant and answer the questions set in the admin (one set for every store).

import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import SalesPersonSelect from '@/components/features/checkout/SalesPersonSelect';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { useSalesPersonOptions } from '@/hooks/schemes/useSalesPersonOptions';
import { cn } from '@/lib/utils';
import {
  OTHER, OTHER_TEXT_MAX, TEXT_MAX, askedQuestions, choicesOf, isAnswered,
} from '@/lib/lossOfSale/questions';

const SCROLLER_ID = 'main-content';
const todayLabel = () => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(new Date());

function scrollToId(id) {
  const target = document.getElementById(id);
  const scroller = document.getElementById(SCROLLER_ID);
  if (!target || !scroller) return;
  const stickyHeight = document.getElementById('los-progress')?.offsetHeight ?? 0;
  const top = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top - stickyHeight - 12;
  scroller.scrollBy({ top, behavior: 'smooth' });
}

function Choice({ multiple, selected, onClick, children }) {
  return (
    <button
      type="button"
      role={multiple ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        // Redesign 2026-12-29 (Pearl): same answer tiles as the Voice of Lucira form.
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
          'flex size-5 shrink-0 items-center justify-center border',
          multiple ? 'rounded-md' : 'rounded-full',
          selected ? 'border-primary bg-primary text-primary-foreground' : 'border-[#D9CFCC] bg-white',
        )}
      >
        {selected && <Check size={12} strokeWidth={3} />}
      </span>
      {children}
    </button>
  );
}

function Fixed({ label, value }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground wrap-break-word">{value || '—'}</dd>
    </div>
  );
}

function QuestionCard({ question, number, value, otherText, answered, highlighted, onAnswer, onOtherText }) {
  const labelId = `los-${question.id}-label`;
  const multiple = question.type === 'multiple';
  const picked = multiple ? (value ?? []) : value;
  const otherPicked = multiple ? picked.includes(OTHER) : picked === OTHER;

  const toggle = (choice) => {
    if (!multiple) return onAnswer(choice);
    onAnswer(picked.includes(choice) ? picked.filter((c) => c !== choice) : [...picked, choice]);
  };

  return (
    <div
      id={`los-${question.id}`}
      className={cn(
        'flex flex-col gap-3.5 app-card rounded-2xl p-4 transition-shadow sm:p-5',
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
          {answered ? <Check size={14} strokeWidth={3} /> : number}
        </span>
        <p id={labelId} className="pt-1 text-sm font-semibold leading-snug text-foreground sm:text-base">
          {question.text}
          {question.required ? <span className="text-destructive"> *</span> : <span className="font-normal text-muted-foreground"> (optional)</span>}
        </p>
      </div>
      {multiple && <p className="-mt-1 text-xs text-muted-foreground sm:pl-11">Pick all that apply.</p>}

      {question.type === 'single' || multiple ? (
        <div role={multiple ? 'group' : 'radiogroup'} aria-labelledby={labelId} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {choicesOf(question).map((c) => (
            <Choice key={c} multiple={multiple} selected={multiple ? picked.includes(c) : picked === c} onClick={() => toggle(c)}>
              {c}
            </Choice>
          ))}
        </div>
      ) : question.type === 'long' ? (
        <Textarea
          value={value ?? ''}
          onChange={(e) => onAnswer(e.target.value)}
          maxLength={TEXT_MAX.long}
          rows={4}
          aria-labelledby={labelId}
          className="rounded-xl bg-white"
          placeholder="Type here"
        />
      ) : (
        <Input
          value={value ?? ''}
          onChange={(e) => onAnswer(question.type === 'number' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value)}
          inputMode={question.type === 'number' ? 'decimal' : undefined}
          maxLength={question.type === 'number' ? 15 : TEXT_MAX.short}
          aria-labelledby={labelId}
          placeholder={question.type === 'number' ? 'Enter a number' : 'Type here'}
          className="h-11 rounded-xl bg-white"
        />
      )}

      {otherPicked && (
        <Input
          autoFocus
          value={otherText ?? ''}
          onChange={(e) => onOtherText(e.target.value)}
          maxLength={OTHER_TEXT_MAX}
          placeholder="Please specify"
          aria-label={`Other answer for ${question.text}`}
          className="h-11 rounded-xl bg-white"
        />
      )}
    </div>
  );
}

/**
 * @param {{
 *   storeId: number, storeName: string, customer: { name: string, mobile: string|null }, initialJc?: { id, name },
 *   questions: object[], isSubmitting: boolean, header?: React.ReactNode, notice?: React.ReactNode,
 *   onSubmit: (v: { jc: { id, name }, answers: object, otherText: object }) => void,
 * }} props
 */
export default function LossOfSaleForm({ storeId, storeName, customer, initialJc, questions, isSubmitting, header, notice, onSubmit }) {
  const { salesPersons } = useSalesPersonOptions(storeId);
  const [jcId, setJcId] = useState(initialJc?.id ?? null);
  const [answers, setAnswers] = useState({});
  const [otherText, setOtherText] = useState({});
  const [highlight, setHighlight] = useState(null);

  const asked = askedQuestions(questions);
  const done = (q) => isAnswered(q, answers[q.id], otherText[q.id]);
  const required = asked.filter((q) => q.required);
  const answeredCount = required.filter(done).length;
  const percent = required.length ? Math.round((answeredCount / required.length) * 100) : 100;
  const jcName = salesPersons.find((p) => p.employee_id === jcId)?.employee_name
    ?? (initialJc?.id === jcId ? initialJc?.name : null);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!jcId || !jcName) {
      setHighlight('jc');
      scrollToId('los-jc');
      return toast.error('Select the Jewelry Consultant.');
    }
    const missing = asked.find((q) => {
      const value = answers[q.id];
      const empty = value == null || value === '' || (Array.isArray(value) && !value.length);
      return empty ? q.required : !done(q);
    });
    if (missing) {
      setHighlight(missing.id);
      scrollToId(`los-${missing.id}`);
      const value = answers[missing.id];
      const needsOther = (Array.isArray(value) ? value : [value]).includes(OTHER);
      return toast.error(needsOther ? `Please type the "Other" answer for "${missing.text}".` : `Please answer "${missing.text}".`);
    }
    const cleaned = Object.fromEntries(asked
      .filter((q) => answers[q.id] != null && answers[q.id] !== '' && !(Array.isArray(answers[q.id]) && !answers[q.id].length))
      .map((q) => [q.id, q.type === 'number' ? Number(answers[q.id]) : answers[q.id]]));
    const others = Object.fromEntries(Object.entries(otherText).filter(([id]) => {
      const v = cleaned[id];
      return (Array.isArray(v) ? v : [v]).includes(OTHER);
    }));
    onSubmit({ jc: { id: jcId, name: jcName }, answers: cleaned, otherText: others });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div id="los-progress" className="glass-strong sticky top-2 z-20 rounded-2xl px-4 pt-3 pb-3 md:px-5">
        {header}
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="font-medium text-foreground">{answeredCount} of {required.length} required answered</span>
          <span className="rounded-full bg-[#F6EEEC] px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Loss of sale form progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="mt-2 h-2 overflow-hidden rounded-full bg-[#F3EFED]"
        >
          <div className="h-full rounded-full bg-[linear-gradient(90deg,#7A5A57,#5A413F)] transition-[width] duration-300" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {notice}

      <dl className="rates-card grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-4 sm:p-5">
        <Fixed label="Store" value={storeName} />
        <Fixed label="Date" value={todayLabel()} />
        <Fixed label="Customer" value={customer.name} />
        <Fixed label="Mobile" value={customer.mobile} />
      </dl>

      <div
        id="los-jc"
        className={cn(
          'flex flex-col gap-2 app-card rounded-2xl p-4 sm:p-5',
          highlight === 'jc' && !jcName ? 'ring-2 ring-[#C4574C]/40' : '',
        )}
      >
        <p className="text-sm font-semibold text-foreground sm:text-base">
          Jewelry Consultant <span className="text-destructive">*</span>
        </p>
        <div className="sm:max-w-sm">
          <SalesPersonSelect companyId={storeId} value={jcId} onChange={setJcId} />
        </div>
      </div>

      {asked.map((q, i) => (
        <QuestionCard
          key={q.id}
          question={q}
          number={i + 1}
          value={answers[q.id]}
          otherText={otherText[q.id]}
          answered={done(q)}
          highlighted={highlight === q.id && !done(q)}
          onAnswer={(value) => setAnswers((prev) => ({ ...prev, [q.id]: value }))}
          onOtherText={(text) => setOtherText((prev) => ({ ...prev, [q.id]: text }))}
        />
      ))}

      <div className="glass-strong sticky bottom-2 z-20 mt-2 rounded-2xl px-4 py-3 md:px-5">
        <div className="flex items-center justify-between gap-3">
          <p className="hidden text-sm text-muted-foreground sm:block">
            {answeredCount === required.length ? 'All required questions answered.' : `${required.length - answeredCount} required left`}
          </p>
          <Button type="submit" className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)] sm:w-auto sm:min-w-56" disabled={isSubmitting}>
            {isSubmitting ? <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Saving…</> : 'Submit loss of sale'}
          </Button>
        </div>
      </div>
    </form>
  );
}
