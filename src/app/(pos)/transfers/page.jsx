'use client';

import { Suspense, useState } from 'react';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ArrowLeftRight, Plus, X, RefreshCw,
  Calendar, User, Hash, IndianRupee, Building2, Package, StickyNote, Store, Camera,
} from 'lucide-react';

import { useInterstoreReturns } from '@/hooks/interstoreReturn/useInterstoreReturns';
import { useInterstoreReturnDetail } from '@/hooks/interstoreReturn/useInterstoreReturnDetail';
import { useSoldItemsAcrossBranches } from '@/hooks/interstoreReturn/useSoldItemsAcrossBranches';
import {
  useCreateInterstoreReturn,
  useInterstoreReturnLifecycleActions,
} from '@/hooks/interstoreReturn/useInterstoreReturnMutations';
import {
  calculateInterstoreReturnItems,
  mapReturnLineToInterstoreReturnLine,
  updateInterstoreReturnEntity,
  interstoreReturnStoreRole,
} from '@/services/interstoreReturnService';
import { useActiveStore } from '@/hooks/store/useActiveStore';
import { fileToDataUrl } from '@/lib/files/fileToDataUrl';
import { selectCartCustomerId, selectCartCustomerName } from '@/store/slices/cartSlice';
import { selectActiveStoreId } from '@/store/slices/storeSlice';
import APP_CONFIG from '@/constants/appConfig';
import { todayDateString, formatDatePadded } from '@/lib/dateUtils';
import { formatAmountOrDash } from '@/lib/priceUtils';

import StepHeader from '@/components/features/checkout/CheckoutStep';
import {
  PICK_TILE, PICK_ON, PICK_OFF, FIELD, TEXTAREA, PICK_GRID, SUBMIT,
  PickCheck, SoftNote, TotalBand, ActionBar,
} from '@/components/features/repair/repairUi';
import BottomSheet from '@/components/shared/BottomSheet';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import DocumentCard from '@/components/shared/DocumentCard';
import PillTabs from '@/components/shared/PillTabs';
import CustomerAttachedBanner from '@/components/shared/CustomerAttachedBanner';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import ListRowsSkeleton from '@/components/shared/ListRowsSkeleton';
import LinePhotoPicker from '@/components/shared/LinePhotoPicker';
import PageLoader from '@/components/shared/PageLoader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';

const formatINR = formatAmountOrDash;
const formatDate = formatDatePadded;
const { INTERSTORE_RETURN_STATUS } = APP_CONFIG;

function getErrorMessage(error) {
  return (
    error?.response?.data?.Message ??
    error?.response?.data?.message ??
    error?.message ??
    'Something went wrong.'
  );
}

const STATUS_LABEL = {
  [INTERSTORE_RETURN_STATUS.DRAFT]: 'Draft',
  [INTERSTORE_RETURN_STATUS.PENDING_APPROVAL]: 'Pending Approval',
  [INTERSTORE_RETURN_STATUS.APPROVED]: 'Approved',
  [INTERSTORE_RETURN_STATUS.PENDING_SETTLEMENT]: 'Pending Settlement',
  [INTERSTORE_RETURN_STATUS.CLOSED]: 'Closed',
  [INTERSTORE_RETURN_STATUS.REJECTED]: 'Rejected',
  [INTERSTORE_RETURN_STATUS.PERMANENTLY_CLOSED]: 'Permanently Closed',
  [INTERSTORE_RETURN_STATUS.DEEMED_SUPPLY]: 'Deemed Supply',
};

// Redesign 2026-12-29 (Pearl): the same soft status tints as orders, repair and transactions.
const TINT = {
  neutral: 'bg-[#F3EFED] text-[#6B5B58]',
  info: 'bg-[#E8EEF8] text-[#2F4A7A]',
  success: 'bg-[#E2F3E8] text-[#145C37]',
  warning: 'bg-[#F8EBD5] text-[#6F4A1B]',
  danger: 'bg-[#FAE6E3] text-[#86352E]',
};
const STATUS_CHIP_CLASS = {
  [INTERSTORE_RETURN_STATUS.DRAFT]: TINT.neutral,
  [INTERSTORE_RETURN_STATUS.PENDING_APPROVAL]: TINT.warning,
  [INTERSTORE_RETURN_STATUS.APPROVED]: TINT.success,
  [INTERSTORE_RETURN_STATUS.PENDING_SETTLEMENT]: TINT.warning,
  [INTERSTORE_RETURN_STATUS.CLOSED]: TINT.success,
  [INTERSTORE_RETURN_STATUS.REJECTED]: TINT.danger,
  [INTERSTORE_RETURN_STATUS.PERMANENTLY_CLOSED]: TINT.neutral,
  [INTERSTORE_RETURN_STATUS.DEEMED_SUPPLY]: TINT.info,
};

function StatusChip({ status }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_CHIP_CLASS[status] ?? TINT.neutral}`}>
      {STATUS_LABEL[status] ?? `Status ${status}`}
    </span>
  );
}

// A sold-item row has no single stable id — identify it the same way the
// document itself does, same convention as the same-store Returns picker.
const soldItemKey = (row) => `${row.document_no ?? ''}#${row.item_line_no ?? ''}`;

// ── Create flow ──────────────────────────────────────────────────────────

const createSchema = z.object({
  document_date: z.string().min(1, 'Required'),
  remark: z.string().optional(),
  selected_keys: z.array(z.string()).min(1, 'Select at least one item'),
});

function InterstoreReturnCreateForm({ onDone }) {
  const receivingStoreId = useSelector(selectActiveStoreId);
  const customerId = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);
  const { soldItems, isLoading: soldLoading, isError: soldError, refetch: refetchSold } =
    useSoldItemsAcrossBranches(customerId);

  const [photosByKey, setPhotosByKey] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(createSchema),
    defaultValues: { document_date: todayDateString(), remark: '', selected_keys: [] },
  });

  const selectedKeys = watch('selected_keys');
  const selectedRows = soldItems.filter((r) => selectedKeys.includes(soldItemKey(r)));
  const lockedOriginCompanyId = selectedRows[0]?.company_id ?? null;

  const createDoc = useCreateInterstoreReturn();
  const { submitForApproval } = useInterstoreReturnLifecycleActions();

  const toggleItem = (row) => {
    const key = soldItemKey(row);
    setValue(
      'selected_keys',
      selectedKeys.includes(key) ? selectedKeys.filter((k) => k !== key) : [...selectedKeys, key],
      { shouldValidate: true },
    );
  };

  const onSubmit = async (data) => {
    if (!customerId) return toast.error('Assign a customer to the session first.');
    if (!lockedOriginCompanyId) return toast.error('Select at least one item.');
    if (lockedOriginCompanyId === receivingStoreId) {
      return toast.error('The item must have been sold at a DIFFERENT store — pick items from another branch, or use a same-store Return instead.');
    }
    const missingPhoto = selectedRows.find((row) => !photosByKey[soldItemKey(row)]);
    if (missingPhoto) return toast.error('Attach a photo for every selected item before submitting.');

    setIsSubmitting(true);
    try {
      const pricedLines = await calculateInterstoreReturnItems({
        items: selectedRows,
        documentDate: new Date(data.document_date),
      });
      if (!pricedLines.length) throw new Error('Could not price the selected items.');
      const lineItems = pricedLines.map((line, i) => mapReturnLineToInterstoreReturnLine(line, i + 1));

      const created = await createDoc.mutateAsync({
        partyId: customerId,
        partyName: customerName,
        originCompanyId: lockedOriginCompanyId,
        receivingCompanyId: receivingStoreId,
        documentDate: new Date(data.document_date).toISOString(),
        remark: data.remark,
        lineItems,
        headerConfig: {
          financialYearId: null,
          isDocumentNumberEditable: false,
          numberOfBackdatedDays: 365,
        },
      });
      const entity = created?.Entity;
      if (!entity?.interstore_return_id) throw new Error('Creation failed — no record returned.');
      const dataUrls = await Promise.all(selectedRows.map((row) => fileToDataUrl(photosByKey[soldItemKey(row)])));
      const entityWithImages = {
        ...entity,
        line_items: (entity.line_items ?? []).map((li, i) => ({
          ...li,
          images: [{ image_path: dataUrls[i] }],
        })),
      };
      await updateInterstoreReturnEntity(entityWithImages);

      await submitForApproval.mutateAsync({ entity, requiredCompanyId: receivingStoreId });
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const total = selectedRows.reduce((s, r) => s + (r.net_amount ?? 0), 0);

  // Redesign 2026-12-29 (Pearl): stepped sections, pick tiles and a pinned action bar,
  // same as Transactions and Repair. Selection, photo and submit logic unchanged.
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} />

      <section className="flex flex-col gap-3">
        <StepHeader icon={Calendar} done={!!watch('document_date')} title={<label htmlFor="isr-date">Date</label>} />
        <Input id="isr-date" type="date" max={todayDateString()} {...register('document_date')} className={`${FIELD} sm:max-w-xs`} />
        {errors.document_date && <p className="text-xs text-destructive">{errors.document_date.message}</p>}
      </section>

      <section className="flex flex-col gap-3">
        <StepHeader
          icon={Package}
          done={selectedRows.length > 0}
          title="Items bought at another store"
          required
          meta={selectedRows.length > 0 ? `${selectedRows.length} selected` : undefined}
        />
        <SoftNote>
          Shows this customer&apos;s purchases from every branch. Pick items from ONE other store —
          a photo is required for each before it can be submitted for approval.
        </SoftNote>

        {!customerId ? (
          <p className="rounded-2xl border border-dashed border-(--pearl-edge) bg-white px-3 py-8 text-center text-sm text-muted-foreground">
            Assign a customer to see their purchases.
          </p>
        ) : soldLoading ? (
          <InlineLoader className="py-6" label="Loading purchases…" />
        ) : soldError ? (
          <ErrorState className="py-6" title="Couldn't load purchases." onRetry={() => refetchSold()} />
        ) : soldItems.length === 0 ? (
          <EmptyState className="border-0 py-6" icon={ArrowLeftRight} title="No purchases found for this customer." description="Only previously sold items can be returned." />
        ) : (
          <div className={PICK_GRID}>
            {soldItems.map((row) => {
              const key = soldItemKey(row);
              const isSelected = selectedKeys.includes(key);
              const isSameStore = row.company_id === receivingStoreId;
              const isLockedOut = !isSelected && lockedOriginCompanyId != null && row.company_id !== lockedOriginCompanyId;
              const disabled = isSameStore || isLockedOut;
              return (
                <div key={key} className="flex flex-col gap-2">
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleItem(row)}
                    aria-pressed={isSelected}
                    className={`${PICK_TILE} min-h-[44px] ${
                      isSelected ? PICK_ON : disabled ? 'cursor-not-allowed border-(--pearl-edge) bg-[#FAF7F5] opacity-55' : PICK_OFF
                    }`}
                  >
                    <PickCheck on={isSelected} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="line-clamp-2 text-sm font-semibold text-foreground">
                        {row.item_name ?? row.item_code ?? `Item ${row.item_line_no}`}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{row.sku} · {row.document_no}</span>
                      {isSameStore && (
                        <span className="w-fit rounded-full bg-[#F8EBD5] px-2 py-0.5 text-[10px] font-semibold text-[#6F4A1B]">
                          Sold at this store — use a same-store Return
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{formatINR(row.net_amount)}</span>
                  </button>
                  {isSelected && (
                    <div className="rounded-2xl bg-white p-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Camera size={12} aria-hidden="true" /> Photo for this item <span className="text-destructive">*</span>
                      </p>
                      <LinePhotoPicker
                        file={photosByKey[key] ?? null}
                        onChange={(file) => setPhotosByKey((prev) => ({ ...prev, [key]: file }))}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {errors.selected_keys && <p className="text-xs text-destructive">{errors.selected_keys.message}</p>}
      </section>

      <section className="flex flex-col gap-3">
        <StepHeader icon={StickyNote} title={<label htmlFor="isr-remark">Remark</label>} />
        <Textarea id="isr-remark" {...register('remark')} rows={2} placeholder="Reason for return, size issue, etc." className={TEXTAREA} />
      </section>

      <ActionBar>
        {total > 0 && (
          <div className="md:min-w-72">
            <TotalBand label="Total return amount" amount={formatINR(total)} />
          </div>
        )}
        <Button type="submit" disabled={isSubmitting || !customerId || selectedRows.length === 0} className={`${SUBMIT} md:px-8`}>
          {isSubmitting ? 'Submitting Interstore Return…' : 'Create & Submit for Approval'}
        </Button>
      </ActionBar>
    </form>
  );
}

// ── Detail sheet ─────────────────────────────────────────────────────────

function RejectDialog({ isOpen, onOpenChange, onConfirm }) {
  const [reasonId, setReasonId] = useState('');
  const [note, setNote] = useState('');

  const handleConfirm = () => {
    onConfirm({ rejectionReasonId: Number(reasonId), rejectionNote: note });
    onOpenChange(false);
    setReasonId('');
    setNote('');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl">
        <DialogHeader>
          <DialogTitle>Reject Interstore Return</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label>Rejection Reason ID</Label>
            <Input type="number" value={reasonId} onChange={(e) => setReasonId(e.target.value)} className={FIELD} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Note</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={TEXTAREA} />
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="h-11 rounded-xl bg-white">Cancel</Button>
          <Button type="button" variant="destructive" disabled={!reasonId} onClick={handleConfirm} className="h-11 rounded-xl font-semibold">Reject</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InterstoreReturnDetailSheet({ interstoreReturnId, onClose }) {
  const myStoreId = useSelector(selectActiveStoreId);
  const { entity, isLoading, isError, refetch } = useInterstoreReturnDetail(interstoreReturnId);
  const { submitForApproval, approve, reject, resubmit, returnToOrigin, localAbsorption } =
    useInterstoreReturnLifecycleActions({ onSuccess: () => refetch() });
  const [confirmAction, setConfirmAction] = useState(null); // { label, mutation, requiredCompanyId }
  const [rejectOpen, setRejectOpen] = useState(false);

  // Redesign 2026-12-29 (Pearl): the shared BottomSheet (side sheet on tablets and up,
  // bottom sheet on phones). Escape is ignored while a confirm/reject dialog is open.
  const closeSheet = () => { if (!confirmAction && !rejectOpen) onClose(); };

  if (isLoading) {
    return (
      <BottomSheet isOpen onClose={onClose} title="Interstore Return">
        <InlineLoader className="py-16" label="Loading…" />
      </BottomSheet>
    );
  }
  if (isError || !entity) {
    return (
      <BottomSheet isOpen onClose={onClose} title="Interstore Return">
        <ErrorState className="py-12" title="Couldn't load this record." onRetry={refetch} />
      </BottomSheet>
    );
  }

  const { isOriginStore, isReceivingStore } = interstoreReturnStoreRole(entity, myStoreId);
  const status = entity.status;

  const actions = [];
  if ((status === INTERSTORE_RETURN_STATUS.DRAFT || status === INTERSTORE_RETURN_STATUS.REJECTED) && isReceivingStore) {
    actions.push({ label: 'Submit for Approval', mutation: submitForApproval, requiredCompanyId: entity.receiving_company_id, variant: 'default' });
  }
  if (status === INTERSTORE_RETURN_STATUS.REJECTED && isReceivingStore) {
    actions.push({ label: 'Resubmit', mutation: resubmit, requiredCompanyId: entity.receiving_company_id, variant: 'default' });
  }
  if (status === INTERSTORE_RETURN_STATUS.PENDING_APPROVAL && isOriginStore) {
    actions.push({ label: 'Approve', mutation: approve, requiredCompanyId: entity.origin_company_id, variant: 'default' });
    actions.push({ label: 'Reject', mutation: reject, requiredCompanyId: entity.origin_company_id, variant: 'destructive', isReject: true });
  }
  if (status === INTERSTORE_RETURN_STATUS.PENDING_SETTLEMENT && isReceivingStore) {
    actions.push({ label: 'Return to Origin', mutation: returnToOrigin, requiredCompanyId: entity.receiving_company_id, variant: 'outline' });
    actions.push({ label: 'Local Absorption', mutation: localAbsorption, requiredCompanyId: entity.receiving_company_id, variant: 'default' });
  }

  const headerRows = [
    { icon: Hash, label: 'Document No', value: entity.document_no ?? `#${entity.interstore_return_id}` },
    { icon: Calendar, label: 'Date', value: formatDate(entity.document_date) },
    { icon: User, label: 'Customer', value: entity.party_name ?? '—' },
    { icon: Building2, label: 'Origin → Receiving', value: `${entity.origin_company_name ?? entity.origin_company_id} → ${entity.receiving_company_name ?? entity.receiving_company_id}` },
    { icon: IndianRupee, label: 'Amount', value: formatINR(entity.net_amount) },
  ];

  const docNo = entity.document_no ?? `#${entity.interstore_return_id}`;
  const facts = headerRows.filter((r) => r.label !== 'Document No' && r.label !== 'Amount');

  return (
    <>
      <BottomSheet
        isOpen
        onClose={closeSheet}
        title="Interstore Return"
        footer={actions.length > 0 ? (
          <div className="flex flex-col gap-2">
            {actions.map((action) => (
              <Button
                key={action.label}
                type="button"
                variant={action.variant}
                className={`h-11 w-full gap-1.5 rounded-xl font-semibold ${
                  action.variant === 'outline' ? 'bg-white' : action.variant === 'default' ? 'shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]' : ''
                }`}
                disabled={action.mutation.isPending}
                onClick={() => (action.isReject ? setRejectOpen(true) : setConfirmAction(action))}
              >
                {action.mutation.isPending ? 'Working…' : action.label}
              </Button>
            ))}
          </div>
        ) : null}
      >
        <div className="flex flex-col gap-4">
          <div className="rates-card flex flex-col gap-3 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E4A1C]">Interstore Return</p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-base font-semibold text-foreground">
                  <Hash size={14} className="shrink-0 text-muted-foreground" aria-hidden="true" />{docNo}
                </p>
              </div>
              <StatusChip status={status} />
            </div>
            <div className="flex items-end justify-between gap-3 border-t border-[rgba(201,162,107,0.3)] pt-3">
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <IndianRupee size={12} aria-hidden="true" /> Amount
              </span>
              <span className="text-xl font-semibold tabular-nums text-foreground">{formatINR(entity.net_amount)}</span>
            </div>
          </div>

          {!isOriginStore && !isReceivingStore && (
            <SoftNote tone="amber">Your current store is neither side of this transfer — no actions available here.</SoftNote>
          )}

          <div className="app-card divide-y divide-(--pearl-edge) rounded-2xl">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-start gap-3 px-4 py-3">
                <span className="brand-coin flex size-8 shrink-0 items-center justify-center rounded-full">
                  <Icon size={14} aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="break-words text-sm font-medium text-foreground">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {entity.remark && (
            <div className="app-card rounded-2xl p-4">
              <p className="mb-1 text-xs text-muted-foreground">Remark</p>
              <p className="text-sm text-foreground">{entity.remark}</p>
            </div>
          )}
          {status === INTERSTORE_RETURN_STATUS.REJECTED && entity.rejection_note && (
            <div className="rounded-2xl bg-[#FDF3F1] p-4 shadow-[inset_0_0_0_1px_#F0CFCB]">
              <p className="mb-1 text-xs font-semibold text-[#86352E]">Rejection reason {entity.rejection_reason_id}</p>
              <p className="text-sm text-foreground">{entity.rejection_note}</p>
            </div>
          )}

          {(entity.line_items ?? []).length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="app-section-title">Items</p>
              {entity.line_items.map((li) => (
                <div key={li.interstore_return_item_id ?? li.line_no} className="app-tile flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="truncate text-sm font-medium text-foreground">{li.item_name ?? li.sku}</p>
                    <span className={`flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      (li.images?.length ?? 0) > 0 ? TINT.success : TINT.danger
                    }`}>
                      <Camera size={10} aria-hidden="true" />
                      {(li.images?.length ?? 0) > 0 ? `${li.images.length} photo(s)` : 'No photo attached'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-foreground">{formatINR(li.valuation_amount)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      {confirmAction && (
        <ConfirmDialog
          isOpen={!!confirmAction}
          onOpenChange={(open) => !open && setConfirmAction(null)}
          title={confirmAction.label}
          description={`${confirmAction.label} this interstore return (${entity.document_no})? This may not be reversible.`}
          confirmLabel={confirmAction.label}
          confirmVariant={confirmAction.variant === 'destructive' ? 'destructive' : 'default'}
          onConfirm={() => confirmAction.mutation.mutate({ entity, requiredCompanyId: confirmAction.requiredCompanyId })}
        />
      )}

      <RejectDialog
        isOpen={rejectOpen}
        onOpenChange={setRejectOpen}
        onConfirm={({ rejectionReasonId, rejectionNote }) =>
          reject.mutate({ entity, requiredCompanyId: entity.origin_company_id, rejectionReasonId, rejectionNote })
        }
      />
    </>
  );
}

// ── List / inbox ─────────────────────────────────────────────────────────

function InterstoreReturnRow({ item, onSelect }) {
  return (
    <DocumentCard
      onSelect={() => onSelect(item)}
      docNo={item.document_no ?? `#${item.interstore_return_id}`}
      status={<StatusChip status={item.status} />}
      customerName={item.party_name ?? 'Unknown customer'}
      date={item.document_date}
      meta={[{ icon: Store, text: `${item.origin_company_code ?? item.origin_company_id} → ${item.receiving_company_code ?? item.receiving_company_id}` }]}
      amountLabel="Return value"
      amount={item.net_amount}
    />
  );
}

const MODE_TABS = [
  { id: 'inbox', label: 'Inbox' },
  { id: 'outbox', label: 'Submitted' },
  { id: 'all', label: 'All' },
];

function InterstoreReturnList() {
  const [mode, setMode] = useState('inbox');
  const [pendingOnly, setPendingOnly] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const { rows, isLoading, isFetching, isError, refetch } = useInterstoreReturns({ mode, pendingOnly });

  // Redesign 2026-12-29 (Pearl): segmented mode tabs, a pending toggle chip and the
  // DocumentCard grid used by orders, invoices and transactions.
  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 sm:w-96">
          <PillTabs
            tabs={MODE_TABS}
            value={mode}
            getKey={(t) => t.id}
            onChange={(id) => {
              setMode(id);
              if (id === 'all') setPendingOnly(false);
            }}
          />
        </div>
        <button
          type="button"
          onClick={() => setPendingOnly((v) => !v)}
          aria-pressed={pendingOnly}
          className={`h-9 w-fit rounded-full px-3.5 text-xs font-semibold transition-colors ${
            pendingOnly ? 'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.4)]' : 'bg-white text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)] hover:text-foreground'
          }`}
        >
          {pendingOnly ? 'Pending only' : 'All statuses'}
        </button>
      </div>

      {isLoading ? (
        <ListRowsSkeleton rows={5} lines={3} />
      ) : isError ? (
        <div className="app-card flex flex-col items-center gap-3 rounded-3xl py-12">
          <p className="text-sm text-muted-foreground">Failed to load interstore returns.</p>
          <Button variant="outline" size="sm" onClick={refetch} className="gap-1.5 rounded-full bg-white">
            <RefreshCw className="h-3.5 w-3.5" /> Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState className="app-card rounded-3xl border-0 py-14" icon={ArrowLeftRight} title="Nothing here." description="No interstore returns match this filter." />
      ) : (
        <>
          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            {rows.length} {rows.length === 1 ? 'transfer' : 'transfers'}
            {isFetching && <span className="flex items-center gap-1"><RefreshCw className="h-3 w-3 animate-spin" /> Updating…</span>}
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {rows.map((row) => (
              <InterstoreReturnRow key={row.interstore_return_id} item={row} onSelect={(r) => setSelectedId(r.interstore_return_id)} />
            ))}
          </div>
        </>
      )}

      {selectedId && (
        <InterstoreReturnDetailSheet interstoreReturnId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </>
  );
}

function TransfersScreen() {
  const [view, setView] = useState('list'); // 'list' | 'new'
  const storeId = useSelector(selectActiveStoreId);
  useActiveStore();

  // Redesign 2026-12-29 (Pearl): page hint + New button on one row, the New form as one
  // full-width card with a brand-coin header, same as Transactions and Repair.
  return (
    <div className="flex flex-col gap-4 p-4 pb-8 md:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ArrowLeftRight size={14} className="shrink-0 text-primary/70" aria-hidden="true" />
          Cross-branch customer returns
        </p>
        {storeId && (
          <Button
            variant={view === 'new' ? 'outline' : 'default'}
            className={`h-11 shrink-0 gap-1.5 rounded-xl px-4 font-semibold ${
              view === 'new'
                ? 'border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white'
                : 'shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]'
            }`}
            onClick={() => setView((v) => (v === 'new' ? 'list' : 'new'))}
          >
            {view === 'new' ? <><X className="h-4 w-4" /> Cancel</> : <><Plus className="h-4 w-4" /> New Transfer</>}
          </Button>
        )}
      </div>

      {!storeId && (
        <EmptyState className="app-card rounded-3xl border-0 py-14" icon={ArrowLeftRight} title="No store selected." description="Please switch to a store to view interstore returns." />
      )}

      {storeId && view === 'list' && <InterstoreReturnList />}

      {storeId && view === 'new' && (
        <div className="app-card flex w-full flex-col gap-5 rounded-3xl p-4 sm:p-6">
          <div className="flex items-center gap-3 border-b border-(--pearl-edge) pb-4">
            <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full">
              <ArrowLeftRight size={16} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight text-foreground">New Interstore Return</h2>
              <p className="text-xs text-muted-foreground">Take back an item the customer bought at another branch.</p>
            </div>
          </div>
          <InterstoreReturnCreateForm onDone={() => setView('list')} />
        </div>
      )}
    </div>
  );
}

export default function TransfersPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TransfersScreen />
    </Suspense>
  );
}
