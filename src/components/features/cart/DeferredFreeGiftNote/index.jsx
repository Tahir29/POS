import { Gift } from 'lucide-react';
import { getDeferredFreeGifts } from '@/services/checkoutPricingService';

export default function DeferredFreeGiftNote({ items, invoice, order, className = '' }) {
  const gifts = getDeferredFreeGifts(items, { invoice, order });
  if (!gifts) return null;
  const label = gifts.name ? `${gifts.quantity} × ${gifts.name}` : `${gifts.quantity} free gift${gifts.quantity === 1 ? '' : 's'}`;
  return (
    <div className={`flex items-start gap-2 rounded-2xl bg-[#FDF8EF] px-3.5 py-3 text-xs text-foreground shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)] ${className}`}>
      <Gift size={14} className="mt-0.5 shrink-0 text-[#8A6430]" aria-hidden="true" />
      <p>
        Offer applied: <strong>{label}</strong> free. The free {gifts.quantity === 1 ? 'item is' : 'items are'} not
        part of this order; {gifts.quantity === 1 ? 'it is' : 'they are'} added when the order is billed.
      </p>
    </div>
  );
}
