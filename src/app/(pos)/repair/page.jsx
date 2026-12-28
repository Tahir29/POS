'use client';

import { Suspense, useState } from 'react';
import { useSelector } from 'react-redux';
import { Wrench, PackageCheck, Receipt, Inbox, Truck, Plus, X } from 'lucide-react';
import { selectActiveStoreId, selectActiveStoreCode } from '@/store/slices/storeSlice';
import PageLoader from '@/components/shared/PageLoader';
import EmptyState from '@/components/shared/EmptyState';
import PillTabs from '@/components/shared/PillTabs';
import { Button } from '@/components/ui/button';
import RepairDocumentList from '@/components/features/repair/RepairDocumentList';
import NewRepairOrderForm from '@/components/features/repair/NewRepairOrderForm';
import NewRepairInvoiceForm from '@/components/features/repair/NewRepairInvoiceForm';
import NewReturnToStoreForm from '@/components/features/repair/NewReturnToStoreForm';

const ORDERS = {
  id: 'orders', label: 'Repair Orders', icon: Wrench,
  hint: 'Pieces accepted for repair at this store.',
  emptyTitle: 'No repair orders yet', newLabel: 'New Repair Order', NewForm: NewRepairOrderForm,
};
const RECEIPTS_FROM_HO = {
  id: 'receipts', label: 'Receipt From HO', icon: PackageCheck,
  hint: 'Repaired pieces Head Office has sent back. Authorise each one when it reaches the store.',
  emptyTitle: 'Nothing has come back from Head Office',
};
const INVOICES = {
  id: 'invoices', label: 'Repair Invoices', icon: Receipt, showAmount: true,
  hint: 'Bill the customer when they collect a repaired piece.',
  emptyTitle: 'No repair invoices yet', newLabel: 'New Repair Invoice', NewForm: NewRepairInvoiceForm,
};
const RECEIPTS_FROM_STORE = {
  id: 'ins', label: 'Receipt From Store', icon: Inbox,
  hint: 'Repair orders stores have sent to Head Office. Authorise each one when it arrives.',
  emptyTitle: 'No repairs received from stores',
};
const RETURNS_TO_STORE = {
  id: 'outs', label: 'Return To Store', icon: Truck,
  hint: 'Repaired pieces sent back to stores. The store authorises each one under Receipt From HO.',
  emptyTitle: 'No returns to stores', newLabel: 'New Return To Store', NewForm: NewReturnToStoreForm,
};

const STORE_TABS = [ORDERS, RECEIPTS_FROM_HO, INVOICES];
const HO_TABS = [ORDERS, RECEIPTS_FROM_STORE, RETURNS_TO_STORE, INVOICES];

function RepairScreen() {
  const storeId = useSelector(selectActiveStoreId);
  const storeCode = useSelector(selectActiveStoreCode);
  const tabs = storeCode === 'HO' ? HO_TABS : STORE_TABS;
  const [activeId, setActiveId] = useState(ORDERS.id);
  const [creating, setCreating] = useState(false);
  const tab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  if (!storeId) {
    return (
      <div className="p-4 md:p-6">
        <EmptyState className="app-card rounded-3xl border-0 py-14" icon={Wrench} title="Select a store to see repairs." />
      </div>
    );
  }

  const TabIcon = tab.icon;

  // Redesign 2026-12-28 (Pearl): segmented tabs and the toolbar on one row (stacked on
  // phones), the tab's hint under them, and the New form as one full-width card.
  return (
    <div className="flex flex-col gap-4 p-4 pb-8 md:p-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 lg:flex-1">
          <PillTabs
            tabs={tabs}
            value={tab.id}
            onChange={(id) => { setActiveId(id); setCreating(false); }}
            getKey={(t) => t.id}
            scrollable
          />
        </div>
        {tab.NewForm && (
          <Button
            variant={creating ? 'outline' : 'default'}
            className={`h-11 gap-1.5 rounded-xl px-4 font-semibold lg:shrink-0 ${
              creating
                ? 'border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white'
                : 'shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]'
            }`}
            onClick={() => setCreating((c) => !c)}
          >
            {creating ? <><X className="h-4 w-4" /> Cancel</> : <><Plus className="h-4 w-4" /> {tab.newLabel}</>}
          </Button>
        )}
      </div>

      {!creating && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <TabIcon size={14} className="shrink-0 text-primary/70" aria-hidden="true" />
          {tab.hint}
        </p>
      )}

      {creating && tab.NewForm ? (
        <div key={`new-${tab.id}-${storeId}`} className="app-card flex w-full flex-col gap-5 rounded-3xl p-4 sm:p-6">
          <div className="flex items-center gap-3 border-b border-(--pearl-edge) pb-4">
            <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full">
              <TabIcon size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-foreground">{tab.newLabel}</h2>
              <p className="text-xs text-muted-foreground">{tab.hint}</p>
            </div>
          </div>
          <tab.NewForm onDone={() => setCreating(false)} />
        </div>
      ) : (
        <RepairDocumentList
          key={`${tab.id}-${storeId}`}
          kind={tab.id}
          emptyTitle={tab.emptyTitle}
          showAmount={tab.showAmount}
          icon={tab.icon}
        />
      )}
    </div>
  );
}

export default function RepairPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <RepairScreen />
    </Suspense>
  );
}
