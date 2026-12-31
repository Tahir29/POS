'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { Plus, Sparkles } from 'lucide-react';

import TicketList from '@/components/features/ticketing/TicketList';
import TicketSummary from '@/components/features/ticketing/TicketSummary';
import { Button } from '@/components/ui/button';
import { useTickets } from '@/hooks/ticketing/useTickets';
import { selectActiveStoreId } from '@/store/slices/storeSlice';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';

export default function TicketingPage() {
  const storeId = useSelector(selectActiveStoreId);
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  const [range, setRange] = useState({ from: '', to: '' });
  const [viewRows, setViewRows] = useState([]);
  const onViewChange = useCallback(({ rows }) => setViewRows(rows), []);
  const { isFetching, isError } = useTickets({ range });

  return (
    <div className="p-4 pb-8 flex flex-col gap-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="app-icon-badge size-10 shrink-0"><Sparkles size={16} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h1 className="app-section-title">Custom order tickets</h1>
            <p className="text-xs text-muted-foreground">
              Design requests sent to the CAD team, from estimate to order{isSuperAdmin ? ' · all stores' : ''}
            </p>
          </div>
        </div>
        {storeId && (
          <Button asChild className="h-11 gap-1.5 rounded-xl shadow-[0_10px_22px_-12px_rgba(90,65,63,0.85)]">
            <Link href="/ticketing/new">
              <Plus size={16} aria-hidden="true" /> Create new ticket
            </Link>
          </Button>
        )}
      </div>

      {storeId ? (
        <>
          <TicketSummary rows={viewRows} range={range} ready={!isFetching && !isError} />
          <TicketList
            sideTabs
            range={range}
            onRangeChange={setRange}
            onViewChange={onViewChange}
          />
        </>
      ) : (
        <div className="app-card rounded-3xl p-6 text-center">
          <p className="text-sm text-muted-foreground">No store selected. Please switch to a store to view tickets.</p>
        </div>
      )}
    </div>
  );
}
