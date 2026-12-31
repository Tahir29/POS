import { LIVE_REPORT_REFRESH_MS } from '@/hooks/reports/liveReportOptions';

/** "How these numbers are calculated" panel: notes is [term, explanation][]. */
export function ReportNotes({ notes, title = 'How these numbers are calculated' }) {
  if (!notes?.length) return null;
  return (
    // Redesign 2026-12-29 (Pearl): a soft pearl card; each term as a small cocoa label.
    <div className="app-card rounded-2xl p-4">
      <p className="mb-3 text-sm font-semibold text-foreground">{title}</p>
      <dl className="flex flex-col gap-2.5 text-xs md:gap-2">
        {notes.map(([term, text]) => (
          <div key={term} className="flex flex-col gap-1 md:flex-row md:items-baseline md:gap-3">
            <dt className="w-fit shrink-0 rounded-full bg-[#F6EEEC] px-2 py-0.5 text-[11px] font-semibold text-primary md:w-32 md:text-center">{term}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function LiveStatus({ updatedAt, isRefreshing, isLive, refreshMs = LIVE_REPORT_REFRESH_MS }) {
  if (!updatedAt) return null;
  const time = new Date(updatedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  return (
    <p className="flex w-fit items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-xs text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]" aria-live="polite">
      <span className={`size-1.5 rounded-full ${isLive ? 'bg-[#2F8A57] motion-safe:animate-pulse' : 'bg-[#C9B9B5]'}`} aria-hidden="true" />
      {isRefreshing ? 'Refreshing…' : `Updated ${time}`}
      {isLive && ` · refreshes every ${refreshMs / 60000} minutes while open`}
    </p>
  );
}
