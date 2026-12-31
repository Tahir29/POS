'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { ArrowLeft, Sparkles } from 'lucide-react';

import TicketForm from '@/components/features/ticketing/TicketForm';
import TicketMultiForm from '@/components/features/ticketing/TicketMultiForm';
import { MULTI_PRODUCT_TICKETS_ENABLED } from '@/lib/ticketing/constants';
import { ticketHref } from '@/components/features/ticketing/TicketList';
import { Button } from '@/components/ui/button';
import { selectActiveStoreId } from '@/store/slices/storeSlice';

export default function NewTicketPage() {
  const router = useRouter();
  const storeId = useSelector(selectActiveStoreId);

  return (
    <div className="p-4 pb-8 flex flex-col gap-4 md:p-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" className="-ml-2 size-9" aria-label="Back to tickets">
          <Link href="/ticketing"><ArrowLeft size={18} aria-hidden="true" /></Link>
        </Button>
        <span className="app-icon-badge size-10 shrink-0"><Sparkles size={16} aria-hidden="true" /></span>
        <div className="min-w-0">
          <h1 className="app-section-title">New custom design request</h1>
          <p className="text-xs text-muted-foreground">Add each product the customer wants; the CAD team sends an estimate for every one</p>
        </div>
      </div>

      {storeId ? (
        MULTI_PRODUCT_TICKETS_ENABLED
          ? <TicketMultiForm onCreated={(ticket) => router.replace(ticketHref(ticket.ticket_number))} />
          : <TicketForm onCreated={(ticket) => router.replace(ticketHref(ticket.ticket_number))} />
      ) : (
        <div className="app-card rounded-3xl p-6 text-center">
          <p className="text-sm text-muted-foreground">No store selected. Please switch to a store to raise a ticket.</p>
        </div>
      )}
    </div>
  );
}
