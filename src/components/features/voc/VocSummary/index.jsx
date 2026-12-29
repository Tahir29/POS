'use client';

import { MessageSquareHeart, ThumbsUp, ShoppingBag, Smile } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NPS_LABEL, NPS_HELP } from '@/lib/voc/questions';

const SATISFACTION_LABELS = {
  q3: 'Overall experience',
  q4: 'Jewelry Consultant',
  q5: 'Collection & designs',
  q6: 'Pricing & value',
};

const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

// Redesign 2026-12-29 (Pearl): number tiles with a cocoa coin, soft bars on a pearl track,
// and a rank number on each "top answers" row so the lists read at a glance.
function Tile({ label, value, sub, icon: Icon, className }) {
  return (
    <div className={cn('app-card flex flex-col gap-2 rounded-2xl p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        {Icon && (
          <span className="brand-coin flex size-8 shrink-0 items-center justify-center rounded-full" aria-hidden="true">
            <Icon size={15} />
          </span>
        )}
      </div>
      <p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{value}</p>
      {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

function BarRow({ label, value, percent, tone = 'bg-primary/80', rank }) {
  return (
    <li className="flex items-start gap-2.5">
      {rank != null && (
        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#F6EEEC] text-[10px] font-semibold text-primary" aria-hidden="true">
          {rank}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-foreground" title={typeof label === 'string' ? label : undefined}>{label}</span>
        <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">{value}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[#F3EFED]" aria-hidden="true">
        <div className={cn('h-full rounded-full transition-[width] duration-500', tone)} style={{ width: `${percent}%` }} />
      </div>
      </div>
    </li>
  );
}

function RankedCard({ title, items, emptyText = 'No answers yet.' }) {
  const total = items.reduce((n, i) => n + i.count, 0);
  return (
    <div className="app-card flex flex-col gap-3 rounded-2xl p-4">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {items.length ? (
        <ul className="flex flex-col gap-3">
          {items.slice(0, 5).map((i, idx) => (
            <BarRow key={i.value} rank={idx + 1} label={i.label} value={`${i.count} · ${pct(i.count, total)}%`} percent={pct(i.count, total)} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      )}
    </div>
  );
}

export default function VocSummary({ summary }) {
  if (!summary) return null;
  const { total, nps, satisfaction, purchased } = summary;
  const bought = purchased.find((p) => p.value === 'yes')?.count ?? 0;
  const npsTone = nps.score == null ? 'text-foreground' : nps.score >= 50 ? 'text-[#145C37]' : nps.score >= 0 ? 'text-[#6F4A1B]' : 'text-[#86352E]';

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Responses" value={total} icon={MessageSquareHeart} sub="Feedback forms filled" />
        <Tile
          label={NPS_LABEL}
          icon={ThumbsUp}
          value={<span className={npsTone}>{nps.score ?? '—'}</span>}
          sub={(
            <>
              <p>{nps.responses ? `${nps.promoters} promoters · ${nps.passives} passive · ${nps.detractors} detractors` : 'No scores yet'}</p>
              <p className="mt-1 text-[11px] leading-snug">{NPS_HELP}</p>
            </>
          )}
        />
        <Tile label="Purchased" icon={ShoppingBag} value={total ? `${pct(bought, total)}%` : '—'} sub={total ? `${bought} of ${total} customers` : null} />
        <Tile
          label="Avg. satisfaction"
          icon={Smile}
          value={(() => {
            const scored = satisfaction.filter((s) => s.percent != null);
            return scored.length ? `${Math.round(scored.reduce((n, s) => n + s.percent, 0) / scored.length)}%` : '—';
          })()}
          sub="Rated the top two options"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className="app-card flex flex-col gap-3 rounded-2xl p-4">
          <p className="text-sm font-semibold text-foreground">Satisfaction</p>
          <ul className="flex flex-col gap-3">
            {satisfaction.map((s) => (
              <BarRow
                key={s.id}
                label={SATISFACTION_LABELS[s.id] ?? s.question}
                value={s.percent == null ? '—' : `${s.percent}%`}
                percent={s.percent ?? 0}
                tone={s.percent == null ? 'bg-muted' : s.percent >= 80 ? 'bg-[#3E9B66]' : s.percent >= 60 ? 'bg-[#C9A26B]' : 'bg-[#C4574C]'}
              />
            ))}
          </ul>
        </div>
        <RankedCard title="Why customers didn't buy" items={summary.notBuying} />
        <RankedCard title="Brand last purchased from" items={summary.brands} />
        <RankedCard title="How they heard about Lucira" items={summary.awareness} />
        <RankedCard title="What would win them from other brands" items={summary.whyOthers} />
        <RankedCard title="Why buyers chose Lucira" items={summary.whyBought} />
      </div>
    </div>
  );
}
