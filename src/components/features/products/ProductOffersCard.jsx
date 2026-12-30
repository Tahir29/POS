'use client';

import { BadgePercent, RotateCw } from 'lucide-react';
import { formatAmount as money } from '@/lib/priceUtils';

const OFFER = 'text-[#86352E]';
const trim = (v, digits = 3) => Number(Number(v).toFixed(digits)).toLocaleString('en-IN', { maximumFractionDigits: digits });

/** What the offer takes, in words: "20% off diamond value (₹16,340)". */
function offerLine(o) {
  const what = o.pct != null ? `${trim(o.pct, 2)}% off ${o.part}` : `Flat off ${o.part}`;
  return o.base != null ? `${what} (${money(o.base)})` : what;
}

/** The tier steps of an offer, the one this piece is in marked. */
function TierSteps({ tiers }) {
  return (
    <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Offer steps">
      {tiers.map((t) => (
        <li
          key={t.group}
          aria-current={t.current ? 'true' : undefined}
          className={`rounded-lg px-2 py-1 text-[11px] tabular-nums ${
            t.current
              ? 'bg-[#86352E]/10 font-semibold text-[#86352E] ring-1 ring-[#86352E]/30'
              : 'bg-muted/70 text-muted-foreground'
          }`}
        >
          {t.range} → {t.pct > 0 ? `${trim(t.pct, 2)}%` : money(t.amount)}
        </li>
      ))}
    </ul>
  );
}

function OfferRow({ offer: o, priced }) {
  const counts = o.status === 'applies';
  const hint = {
    min_bill: `Applies when the bill is ${money(o.minBill)} or more (incl. GST)`,
    no_tier: 'No step of this offer fits this piece',
    blocked: `Can't be combined with ${o.blockedBy}`,
    unknown: 'Worked out at checkout',
  }[o.status];
  const showRatio = o.ratio != null && o.tiers.length > 0;

  return (
    <li className="flex flex-col gap-1 px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${counts ? 'bg-[#86352E]/10 text-[#86352E]' : 'bg-muted text-muted-foreground'}`}>
              {o.code}
            </span>
            <span className="text-sm font-semibold text-foreground">{o.name}</span>
          </p>
          {o.base != null && <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">{offerLine(o)}</p>}
        </div>
        {o.amount > 0 && (
          <span className={`shrink-0 text-sm font-bold tabular-nums ${counts ? OFFER : 'text-muted-foreground line-through decoration-muted-foreground/60'}`}>
            −{money(o.amount)}
          </span>
        )}
      </div>

      {showRatio && (
        <div>
          <p className="text-xs tabular-nums text-muted-foreground">
            Diamond per gram of gold: {trim(priced.diamond_weight)} ct ÷ {trim(priced.net_weight)} g ={' '}
            <span className="font-semibold text-foreground">{trim(o.ratio, 2)}</span>
          </p>
          <TierSteps tiers={o.tiers} />
        </div>
      )}

      {hint && <p className="text-[11px] font-medium text-muted-foreground">{hint}</p>}
    </li>
  );
}

/**
 * Today's automatic offers on this piece, each with the part it works on, its % and the step this piece is in,
 * and the price with them. "Show in breakdown" passes the offer price to the Price Breakdown below.
 * @param {{
 *   priced: object, offers: object[], withOffers: object|null, saving: number,
 *   isLoading: boolean, isError: boolean, onRetry: () => void,
 *   showInBreakdown: boolean, onToggleBreakdown: () => void,
 * }} props
 */
export default function ProductOffersCard({
  priced, offers, withOffers, saving, isLoading, isError, onRetry, showInBreakdown, onToggleBreakdown,
}) {
  if (!priced) return null;

  return (
    <section aria-labelledby="product-offers-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-border bg-accent/5 px-4 py-3 sm:px-5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
          <BadgePercent size={14} aria-hidden="true" />
        </span>
        <h3 id="product-offers-title" className="text-xs font-bold uppercase tracking-wide text-foreground sm:text-sm">
          Offers on this piece
        </h3>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2 px-4 py-3 sm:px-5" aria-busy="true" aria-label="Loading offers">
          <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      ) : isError ? (
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <p className="text-sm text-muted-foreground">Couldn&apos;t load today&apos;s offers.</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-accent hover:bg-accent/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RotateCw size={14} aria-hidden="true" /> Retry
          </button>
        </div>
      ) : offers.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">No automatic offers on this piece today.</p>
      ) : (
        <>
          <ul className="mx-4 my-3 flex flex-col divide-y divide-border/70 overflow-hidden rounded-xl bg-muted/40 sm:mx-5">
            {offers.map((o) => <OfferRow key={o.id} offer={o} priced={priced} />)}
          </ul>

          {withOffers && (
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border bg-accent/5 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground sm:text-sm">Price with offers (incl. GST)</p>
                <p className="text-[11px] tabular-nums text-muted-foreground">
                  <span className="line-through">{money(priced.net_amount)}</span>
                  <span className={`ml-1.5 font-semibold ${OFFER}`}>offers {money(saving)}</span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-base font-bold tabular-nums text-accent sm:text-lg">{money(withOffers.net_amount)}</span>
                <button
                  type="button"
                  onClick={onToggleBreakdown}
                  aria-pressed={showInBreakdown}
                  className={`min-h-11 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    showInBreakdown
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-card text-foreground hover:bg-muted/60'
                  }`}
                >
                  {showInBreakdown ? 'Showing in breakdown' : 'Show in breakdown'}
                </button>
              </div>
            </div>
          )}

          <p className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground sm:px-5">
            Estimate from today&apos;s offers. Checkout confirms the final price.
          </p>
        </>
      )}
    </section>
  );
}
