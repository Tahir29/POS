'use client';

import { ShieldCheck, RefreshCw, Truck, Coins } from 'lucide-react';

const TRUST_BADGES = [
  { icon: ShieldCheck, title: 'IGI Certified',         subtitle: 'Every diamond graded' },
  { icon: RefreshCw,   title: 'Lifetime Exchange',     subtitle: '100% value back' },
  { icon: Truck,       title: 'Free Insured Shipping', subtitle: 'Fully protected' },
  { icon: Coins,       title: 'Lifetime Buyback',      subtitle: 'Transparent rates' },
];

export default function ProductTrustBadge() {
  return (
    <div className="app-card p-2">
      <div className="grid grid-cols-2 gap-1 sm:gap-3 lg:grid-cols-4">
        {TRUST_BADGES.map(({ icon: Icon, title, subtitle }) => (
          <div key={title} className="flex flex-col items-start gap-2 rounded-xl p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
            <span className="app-icon-badge size-10 shrink-0">
              <Icon size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight text-foreground">
                {title}
              </p>
              <p className="mt-0.5 text-xs leading-tight text-muted-foreground">
                {subtitle}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
