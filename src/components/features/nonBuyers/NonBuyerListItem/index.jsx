'use client';

import { Footprints, Ban, Megaphone, Store } from 'lucide-react';
import { formatDatePadded } from '@/lib/dateUtils';
import PhoneLink from '@/components/shared/PhoneLink';
import { CustomerCard, CardHeader, Chip, Figure } from '@/components/features/buyers/buyersUi';

export function daysAgoLabel(days) {
  if (days == null) return null;
  if (days === 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

/**
 * @param {{ nonBuyer: object, onSelect: () => void }} props — a row from
 *   lib/nonBuyers/deriveNonBuyers.js
 */
// Redesign 2026-12-29 (Pearl): same card as Buyers — who they are, then two plain numbers
// (visits, last visit) and soft chips for where they came from. Same data as before.
export default function NonBuyerListItem({ nonBuyer, onSelect }) {
  const {
    name, mobile, visitCount, lastVisitAt, daysSinceLastVisit,
    sources, hasCancelledOrder, storeName,
  } = nonBuyer;
  const ago = daysAgoLabel(daysSinceLastVisit);

  return (
    <CustomerCard onSelect={onSelect}>
      <CardHeader
        name={name || 'Unknown visitor'}
        sub={mobile ? <PhoneLink phone={mobile} className="truncate" /> : 'No mobile number'}
        aside={<Chip tone="cocoa" icon={Footprints}>{visitCount} visit{visitCount !== 1 ? 's' : ''}</Chip>}
      />

      {storeName && (
        <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
          <Store size={13} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
          <span className="truncate">{storeName}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Figure label="Visits" value={visitCount} />
        <Figure label="Last visit" value={formatDatePadded(lastVisitAt)} hint={ago ? ago.charAt(0).toUpperCase() + ago.slice(1) : undefined} />
      </div>

      {(sources?.length > 0 || hasCancelledOrder) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {sources?.map((src) => (
            <Chip key={src} tone="muted" icon={Megaphone}>{src}</Chip>
          ))}
          {hasCancelledOrder && <Chip tone="rose" icon={Ban}>Cancelled order</Chip>}
        </div>
      )}
    </CustomerCard>
  );
}
