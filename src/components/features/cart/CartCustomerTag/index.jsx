'use client';

import { User, X } from 'lucide-react';
import PhoneLink from '@/components/shared/PhoneLink';
import { useEndCustomerVisit } from '@/components/features/voc/VocEndVisitProvider';

/**
 * @param {{
 *   customerName: string | null,
 *   customerMobile: string | null,
 *   onDetach: () => void,
 * }} props
 */
export default function CartCustomerTag({ customerName, customerMobile, onDetach }) {
  const { endVisit, checking } = useEndCustomerVisit();
  if (!customerName) return null;

  return (
    <div className="app-card flex items-center justify-between gap-2 rounded-2xl py-2 pl-3 pr-1">
      <div className="flex items-center gap-3 min-w-0">
        <span className="brand-coin flex size-9 shrink-0 items-center justify-center rounded-full"><User size={16} aria-hidden="true" /></span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground truncate">{customerName}</p>
          {customerMobile && (
            <p className="text-xs text-muted-foreground truncate">
              <PhoneLink phone={customerMobile} />
            </p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => endVisit(onDetach)}
        disabled={checking}
        aria-label={`Remove customer ${customerName}`}
        className="shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}