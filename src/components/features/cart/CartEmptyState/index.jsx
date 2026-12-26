'use client';

import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';

/**
 * @param {{ onNavigate?: () => void }} props
 *   onNavigate - optional callback fired before navigating (e.g. close drawer)
 */
export default function CartEmptyState({ onNavigate }) {
  const router = useRouter();

  const handleBrowse = () => {
    onNavigate?.();
    router.push('/catalog');
  };

  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="brand-coin mb-4 flex size-16 items-center justify-center rounded-full">
        <ShoppingBag size={26} aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-foreground mb-1">Your cart is empty</h3>
      <p className="text-sm text-muted-foreground mb-6 max-w-[24ch]">
        Add products from the catalog to get started.
      </p>
      <button
        type="button"
        onClick={handleBrowse}
        className="min-h-[44px] px-6 rounded-full text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] transition-all active:scale-[0.98]"
      >
        Browse Catalog
      </button>
    </div>
  );
}