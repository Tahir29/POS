'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useCartTotals } from '@/hooks/cart/useCartTotals';
import { roundToNearestRupee } from '@/lib/priceUtils';

/**
 * @param {{
 *   totals?: {subTotal, taxAmount, cgstAmount, sgstAmount, netAmount, discount}|null,
 *   isPricing?: boolean,
 *   creditApplied?: number,
 *   collapsible?: boolean,
 *   discountBreakdown?: {promoCode, promoName, amount, hasEffect}[],
 * }} props
 */

// Same soft gold band as the product page's Price Breakdown total (redesign 2026-12-26).
const TOTAL_BAND = 'mt-1 flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]';

export default function CartSummary({
  totals = null, isPricing = false, creditApplied = 0, collapsible = false, discountBreakdown = [],
}) {
  const cart = useCartTotals();
  const [expanded, setExpanded] = useState(!collapsible);

  const subtotal = totals ? totals.subTotal  : cart.subtotal;
  const discount = totals ? (totals.discount ?? 0) : cart.discount;
  const namedDiscounts = discountBreakdown.filter((b) => b.hasEffect && b.amount > 0);
  const rawTotal   = totals ? totals.netAmount : cart.total;
  const roundedTotal = roundToNearestRupee(rawTotal);
  const roundOff   = +(roundedTotal - rawTotal).toFixed(2);
  const total      = Math.max(0, roundedTotal - creditApplied);
  const gst = totals ? { cgst: totals.cgstAmount ?? 0, sgst: totals.sgstAmount ?? 0 } : null;
  const showBreakdown = !collapsible || expanded;

  const totalRow = (
    <>
      <span className="flex items-center gap-1 text-sm font-semibold text-[#6E4A1C]">
        Total
        {collapsible && (
          expanded
            ? <ChevronUp size={16} className="text-muted-foreground" aria-hidden="true" />
            : <ChevronDown size={16} className="text-muted-foreground" aria-hidden="true" />
        )}
      </span>
      <span className="text-xl font-semibold text-primary tabular-nums">
        ₹{total.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
      </span>
    </>
  );

  return (
    <div className="flex flex-col gap-2 py-2" aria-busy={isPricing || undefined}>
      {showBreakdown && (
        <>
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Subtotal</span>
            <span className="font-medium text-foreground tabular-nums">
              ₹{subtotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
            </span>
          </div>

          {discount > 0 && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Discount</span>
                <span className="font-medium text-status-in-stock">
                  −₹{discount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </span>
              </div>
              {namedDiscounts.map((b) => (
                <div key={b.promoCode} className="flex items-center justify-between gap-2 pl-2 text-xs text-muted-foreground border-l-2 border-status-in-stock/30">
                  <span className="truncate">{b.promoName}</span>
                  <span className="shrink-0 font-medium text-status-in-stock">
                    −₹{b.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </span>
                </div>
              ))}
            </div>
          )}

          {creditApplied > 0 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Credit Applied</span>
              <span className="font-medium text-status-in-stock">
                −₹{creditApplied.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
          )}
          
          {totals && discount > 0 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Taxable Value</span>
              <span className="font-medium text-foreground tabular-nums">
                ₹{totals.taxableAmount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

          {gst && (
            <>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>CGST (1.5%)</span>
                <span className="font-medium text-foreground tabular-nums">
                  ₹{gst.cgst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>SGST (1.5%)</span>
                <span className="font-medium text-foreground tabular-nums">
                  ₹{gst.sgst.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </span>
              </div>
            </>
          )}

          {roundOff !== 0 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Round Off</span>
              <span className="font-medium text-foreground tabular-nums">
                {roundOff > 0 ? '+' : '−'}₹{Math.abs(roundOff).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </span>
            </div>
          )}

        </>
      )}

      {collapsible ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className={TOTAL_BAND + ' w-full text-left'}
        >
          {totalRow}
        </button>
      ) : (
        <div className={TOTAL_BAND}>
          {totalRow}
        </div>
      )}
    </div>
  );
}
