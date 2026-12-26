'use client';

import { useState } from 'react';
import { Hammer } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function MakeToOrderBadge() {
  return (
    <Badge className="h-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25)]">
      <Hammer aria-hidden="true" />
      Made to Order · on request
    </Badge>
  );
}

/**
 * @param {{ item: object, onChange?: (item: object, makeToOrder: boolean) => void, disabled?: boolean }} props
 */
export default function MakeToOrderToggle({ item, onChange, disabled = false }) {
  const [open, setOpen] = useState(false);

  // Billing a booked order (no onChange): just show the state, nothing to switch.
  if (!onChange) return item.makeToOrder ? <MakeToOrderBadge /> : null;

  const confirm = () => {
    onChange(item, true);
    setOpen(false);
  };

  // Redesign 2026-12-26: one two-way switch instead of an outlined button one way and a
  // link the other way. In Stock goes back to the stock piece at once (as "Use stock
  // piece" did); Made to Order still asks first, through the dialog below.
  const segment = (active, tone) => cn(
    'inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[11px] font-semibold transition-all',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
    active ? tone : 'text-foreground/60 hover:text-primary',
  );

  return (
    <>
      <div
        role="radiogroup"
        aria-label="How this piece is supplied"
        className="inline-flex w-fit items-center gap-0.5 rounded-full bg-[#F4EFEC] p-0.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]"
      >
        <button
          type="button"
          role="radio"
          aria-checked={!item.makeToOrder}
          disabled={disabled}
          onClick={() => item.makeToOrder && onChange(item, false)}
          className={segment(!item.makeToOrder, 'bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.22),0_2px_6px_-3px_rgba(31,157,91,0.4)]')}
        >
          In Stock
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={!!item.makeToOrder}
          disabled={disabled}
          onClick={() => !item.makeToOrder && setOpen(true)}
          className={segment(!!item.makeToOrder, 'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25),0_2px_6px_-3px_rgba(192,138,62,0.45)]')}
        >
          <Hammer size={11} aria-hidden="true" />
          Made to Order
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Book as Made to Order?</DialogTitle>
            <DialogDescription>
              {item.itemName ?? 'This item'} is in stock here. If the customer wants a freshly made piece, it can be
              booked as an order instead of billed from stock.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
            <li>The whole cart is placed as one <span className="font-medium text-foreground">Order</span>, not an Invoice.</li>
            <li>The price is recalculated from the design, so it can differ from the stock piece&apos;s price.</li>
            <li>The stock piece stays on the shelf for other customers.</li>
            <li>A delivery date and the order&apos;s advance rules apply.</li>
          </ul>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">Cancel</Button>
            </DialogClose>
            <Button type="button" onClick={confirm}>
              <Hammer aria-hidden="true" />
              Make to order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
