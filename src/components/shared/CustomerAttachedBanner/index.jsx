'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import CustomerSessionSheet from '@/components/features/customers/CustomerSessionSheet';
import { useHasMounted } from '@/hooks/ui/useHasMounted';

export default function CustomerAttachedBanner({
  customerId,
  customerName,
  attachedLabel = 'Customer:',
  emptyMessage = 'Assign a customer from the header before submitting.',
}) {
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const mounted = useHasMounted();

  return (
    <>
      <div
        className={`rounded-2xl p-3 text-sm ${
          customerId
            ? 'bg-[#E2F3E8] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.2)]'
            : 'bg-[#FDF6EA] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]'
        }`}
      >
        {customerId ? (
          <p className="text-[#145C37]">
            {attachedLabel} <strong>{customerName}</strong>
          </p>
        ) : (
          <button
            type="button"
            onClick={() => setIsSheetOpen(true)}
            className="w-full text-left font-medium text-[#6F4A1B] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-sm"
          >
            ⚠ {emptyMessage}
          </button>
        )}
      </div>

      {mounted && createPortal(
        <CustomerSessionSheet
          isOpen={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
        />,
        document.body,
      )}
    </>
  );
}
