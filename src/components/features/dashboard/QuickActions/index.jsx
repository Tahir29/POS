'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import {
  ShoppingBag,
  RotateCcw,
  ArrowLeftRight,
  Gem,
  Coins,
  CreditCard,
  Wallet,
  BookOpen,
  MessageSquareHeart,
  ScanLine,
  BarChart3,
  Ticket,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useBarcodeLookup } from '@/hooks/catalog/useBarcodeLookup';
import { selectActiveStoreId } from '@/store/slices/storeSlice';

const BarcodeScannerModal = dynamic(
  () => import('@/components/features/catalog/BarcodeScannerModal'),
  { ssr: false }
);

const QUICK_ACTIONS = [
  {
    id:          'new-sale',
    label:       'New Sale',
    description: 'Browse catalog',
    icon:        ShoppingBag,
    href:        '/catalog',
    featured:    true,
  },
  {
    id:          'scan-barcode',
    label:       'Scan Barcode',
    description: 'Look up a product',
    icon:        ScanLine,
    kind:        'scan',
  },
  {
    id:          'new-return',
    label:       'New Return',
    description: 'Process a return',
    icon:        RotateCcw,
    href:        '/transactions?tab=returns&new=1',
  },
  {
    id:          'refund',
    hidden:      true, // 2026-12-28: refund payout modes 404 in OrnaVerse — shown again with the Refunds tab
    label:       'Refund',
    description: 'Refund customer',
    icon:        CreditCard,
    href:        '/transactions?tab=refunds&new=1',
  },
  {
    id:          'advance-receipt',
    label:       'Advance Receipt',
    description: 'Collect an advance',
    icon:        Wallet,
    href:        '/transactions?tab=advance-receipt&new=1',
  },
  {
    id:          'exchange',
    label:       'Exchange',
    description: 'Item exchange',
    icon:        ArrowLeftRight,
    href:        '/transactions?tab=exchange&new=1',
  },
  {
    id:          'buyback',
    label:       'Buyback',
    description: 'Buy from customer',
    icon:        Gem,
    href:        '/transactions?tab=buyback&new=1',
  },
  {
    id:          'urd-purchase',
    label:       'URD Purchase',
    description: 'Record purchase',
    icon:        Coins,
    href:        '/transactions?tab=urd&new=1',
  },
  {
    id:          'scheme-payment',
    label:       'Scheme Payment',
    description: 'Collect instalment',
    icon:        BookOpen,
    href:        '/schemes',
  },
  {
    id:          'voc',
    label:       'Voice of Lucira',
    description: 'Customer Feedback',
    icon:        MessageSquareHeart,
    href:        '/voc',
  },
  {
    id:          'ticketing',
    label:       'New Ticket',
    description: 'Custom design request',
    icon:        Ticket,
    href:        '/ticketing/new',
  },
  {
    id:          'reports',
    label:       'Reports',
    description: 'View Reports',
    icon:        BarChart3,
    href:        '/reports',
  },
];

function QuickActionButton({ action, onClick }) {
  const Icon = action.icon;

  return (
    <button
      type="button"
      onClick={() => onClick(action)}
      aria-label={`${action.label} — ${action.description}`}
      // Pearl tile (redesign 2026-12-26): white, lifts with a champagne edge on hover; the featured action (New Sale)
      // is dark cocoa glass like the side menu.
      className={cn(
        'group/qa flex flex-col items-center justify-center gap-2 min-h-[88px] w-full p-2.5',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        action.featured ? 'sidebar-glass rounded-2xl text-white transition-all duration-standard ease-premium hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97]' : 'app-tile text-foreground'
      )}
    >
      <span
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-full',
          action.featured ? 'rates-coin !size-9' : 'app-icon-badge size-9 group-hover/qa:text-[#8A6430]'
        )}
      >
        <Icon size={17} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
      </span>
      <p className="text-center text-[11px] font-semibold leading-tight">{action.label}</p>
    </button>
  );
}

export default function QuickActionGrid() {
  const router = useRouter();
  const activeStoreId = useSelector(selectActiveStoreId);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const { handleBarcodeDetected } = useBarcodeLookup({ storeId: activeStoreId });

  const handleActionClick = (action) => {
    if (action.kind === 'scan') {
      setIsScannerOpen(true);
      return;
    }
    router.push(action.href);
  };

  const handleDetected = (code) => {
    setIsScannerOpen(false);
    handleBarcodeDetected(code);
  };

  return (
    <section aria-labelledby="quick-actions-heading" className="app-card p-5 h-full">
      <h2
        id="quick-actions-heading"
        className="app-section-title mb-3.5"
      >
        Quick Actions
      </h2>

      <div className="grid grid-cols-3 gap-2.5">
        {QUICK_ACTIONS.filter((action) => !action.hidden).map((action) => (
          <QuickActionButton
            key={action.id}
            action={action}
            onClick={handleActionClick}
          />
        ))}
      </div>

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onDetected={handleDetected}
        onClose={() => setIsScannerOpen(false)}
      />
    </section>
  );
}