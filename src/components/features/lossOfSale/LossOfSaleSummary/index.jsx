'use client';

// The period at a glance: how many losses were recorded, and the most common answers to each choice question.

import { HandCoins } from 'lucide-react';
import PearlStat from '@/components/shared/PearlStat';
import { CHOICE_TYPES, OTHER, choicesOf } from '@/lib/lossOfSale/questions';

// Redesign 2026-12-29 (Pearl): same ranked-bar cards as Voice of Lucira (numbered rows, soft track).

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

function RankedCard({ title, items }) {
  const total = items.reduce((n, i) => n + i.count, 0);
  return (
    <div className="app-card flex flex-col gap-3 rounded-2xl p-4">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {items.length ? (
        <ul className="flex flex-col gap-3">
          {items.slice(0, 5).map((i, idx) => (
            <li key={i.value} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F6EEEC] text-[10px] font-semibold text-primary" aria-hidden="true">
                {idx + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-foreground" title={i.value}>{i.value}</span>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{i.count} · {pct(i.count, total)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#F3EFED]" aria-hidden="true">
                  <div className="h-full rounded-full bg-primary/80 transition-[width] duration-500" style={{ width: `${pct(i.count, total)}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No answers yet.</p>
      )}
    </div>
  );
}

export default function LossOfSaleSummary({ summary, questions }) {
  if (!summary) return null;
  const choiceQuestions = questions.filter((q) => !q.hidden && CHOICE_TYPES.includes(q.type));
  const ranked = (q) => {
    const counts = summary.counts?.[q.id] ?? {};
    const known = new Set(choicesOf(q));
    // Answers to choices since removed in the admin are still counted, after the current ones.
    const values = [...choicesOf(q), ...Object.keys(counts).filter((v) => !known.has(v) && v !== OTHER)];
    return values.map((value) => ({ value, count: counts[value] ?? 0 })).filter((i) => i.count).sort((a, b) => b.count - a.count);
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <PearlStat label="Losses recorded" value={summary.total} icon={HandCoins} hint="Visits that ended without a sale in this period" />
      {choiceQuestions.map((q) => <RankedCard key={q.id} title={q.text} items={ranked(q)} />)}
    </div>
  );
}
