'use client';

import { ChevronRight, Phone, MapPin, Mail } from 'lucide-react';
import PhoneLink from '@/components/shared/PhoneLink';
import { CustomerCard, CardHeader } from '@/components/features/buyers/buyersUi';

/**
 * Redesign 2026-12-29 (Pearl): the same customer card as Buyers / Walk-ins — initials coin, name and mobile, then
 * email and city as soft detail rows. Same data and the same onSelect as before.
 *
 * @param {{
 *   customer: { customerId: number, customerName: string, customerMobile: string, customerAddress?: object },
 *   onSelect: () => void,
 * }} props
 */
export default function CustomerListItem({ customer, onSelect }) {
  const { customerName, customerMobile, customerEmail, customerAddress } = customer;
  const location = [customerAddress?.city, customerAddress?.state].filter(Boolean).join(', ');

  return (
    <CustomerCard onSelect={onSelect}>
      <CardHeader
        name={customerName}
        sub={customerMobile ? (
          <span className="flex items-center gap-1.5">
            <Phone size={12} className="shrink-0" aria-hidden="true" />
            <PhoneLink phone={customerMobile} className="truncate" />
          </span>
        ) : null}
        aside={(
          <span className="flex size-8 items-center justify-center rounded-full bg-[#F3EFED] text-muted-foreground transition-colors group-hover:bg-[#F6EEEC] group-hover:text-primary" aria-hidden="true">
            <ChevronRight size={16} />
          </span>
        )}
      />

      {(customerEmail || location) && (
        <div className="flex flex-col gap-1.5 rounded-xl bg-[#FBF8F6] px-3 py-2 text-[13px] text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          {customerEmail && (
            <span className="flex min-w-0 items-center gap-2">
              <Mail size={13} className="shrink-0 text-primary/60" aria-hidden="true" />
              <span className="truncate">{customerEmail}</span>
            </span>
          )}
          {location && (
            <span className="flex min-w-0 items-center gap-2">
              <MapPin size={13} className="shrink-0 text-primary/60" aria-hidden="true" />
              <span className="truncate">{location}</span>
            </span>
          )}
        </div>
      )}
    </CustomerCard>
  );
}
