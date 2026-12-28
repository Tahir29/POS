'use client';

import { Suspense, useState, useCallback } from 'react';
import { useQuery }                        from '@tanstack/react-query';
import { useSelector }                     from 'react-redux';
import { useRouter, useSearchParams }      from 'next/navigation';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver }                     from '@hookform/resolvers/zod';
import { z }                               from 'zod';
import { toast }                           from 'sonner';
import {
  RotateCcw,
  CreditCard,
  FileText,
  ArrowLeftRight,
  ShoppingBag,
  Coins,
  RefreshCw,
  Plus,
  X,
  AlertCircle,
  Check,
  Repeat,
  Wallet,
  ListChecks,
  UserCheck,
  Package,
}                                          from 'lucide-react';

import {
  useReturns,
  useRefunds,
  useCreditNotes,
  useAdvanceReceipts,
  useExchanges,
  useBuybacks,
  useURDPurchases,
}                                          from '@/hooks/transactions/useTransactionLists';
import {
  useCreateReturn,     usePostReturn,
  useCreateRefund,
  useCreateCreditNote, usePostCreditNote,
  useCreateAdvanceReceipt,
  useCreateExchange,   usePostExchange,
  useCreateBuyback,    usePostBuyback,
  useCreateURDPurchase,usePostURDPurchase,
}                                          from '@/hooks/transactions/useTransactionMutations';
import PaymentStatusBadge                  from '@/components/shared/PaymentStatusBadge';
import TransactionDetailSheet              from '@/components/features/transactions/TransactionDetailSheet';
import { usePaymentModesForRefund }        from '@/hooks/checkout/usePaymentModes';
import { validatePayments }                from '@/lib/checkout/paymentModeRules';
import { findReusedPaymentRefs }           from '@/services/advanceReceiptService';
import { useURDMasterItem }                from '@/hooks/transactions/useURDMasterItem';
import SalesPersonSelect                   from '@/components/features/checkout/SalesPersonSelect';
import { useSoldItems }                    from '@/hooks/transactions/useSoldItems';
import { useCustomerCredits }              from '@/hooks/transactions/useCustomerCredits';
import { useOrderHeaderConfig }            from '@/hooks/checkout/useOrderHeaderConfig';
import { buildTransactionHeaderFields }    from '@/services/transactionHeaderService';
import { calculateReturnItems, calculateBuybackItems, calculateExchangeItems, calculateURDItems, applyManualRates } from '@/services/returnItemsService';
import { useCanEditManualRates }            from '@/hooks/transactions/useCanEditManualRates';
import {
  calculateInterstoreReturnItems, mapReturnLineToInterstoreReturnLine,
  createInterstoreReturnWithPhotos,
} from '@/services/interstoreReturnService';
import EmptyState                          from '@/components/shared/EmptyState';
import ErrorState                          from '@/components/shared/ErrorState';
import InlineLoader                        from '@/components/shared/InlineLoader';
import LinePhotoPicker                     from '@/components/shared/LinePhotoPicker';
import ItemSearchPicker                    from '@/components/features/transactions/ItemSearchPicker';
import { useURDItemSearch }                 from '@/hooks/transactions/useURDItemSearch';
import { URD_CATEGORY }                     from '@/services/itemService';
import { selectActiveStoreId }            from '@/store/slices/storeSlice';
import { selectCartCustomerId, selectCartCustomerName, selectCartCustomerMobile } from '@/store/slices/cartSlice';
import APP_CONFIG                         from '@/constants/appConfig';
import { todayDateString, formatDatePadded, resolveDocumentDateTime } from '@/lib/dateUtils';
import { formatAmountOrDash, roundToNearestRupee } from '@/lib/priceUtils';

import PageLoader                          from '@/components/shared/PageLoader';
import CheckoutPaymentSection              from '@/components/features/checkout/CheckoutPaymentSection';
import PillTabs                            from '@/components/shared/PillTabs';
import RemoveLineItemButton                from '@/components/shared/RemoveLineItemButton';
import CustomerAttachedBanner               from '@/components/shared/CustomerAttachedBanner';
import ListRowsSkeleton                    from '@/components/shared/ListRowsSkeleton';
import DocumentCard                        from '@/components/shared/DocumentCard';
import StepHeader                          from '@/components/features/checkout/CheckoutStep';
import { Button }                          from '@/components/ui/button';
import { Input }                           from '@/components/ui/input';
import { Label }                           from '@/components/ui/label';
import { Switch }                          from '@/components/ui/switch';

const formatINR = formatAmountOrDash;
const formatDate = formatDatePadded;

// Redesign 2026-12-28 (Pearl): shared looks for the transaction forms — same
// tiles, total band and buttons as cart / checkout. Markup only.
const PICK_TILE = 'flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors';
const PICK_ON   = 'border-primary bg-[#F6EEEC]';
const PICK_OFF  = 'border-[var(--pearl-edge)] bg-white hover:bg-[#FBF8F6]';
const INPUT_CLS = 'h-11 rounded-xl bg-white tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';
const SUBMIT_CLS = 'mt-1 h-12 rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)]';

function TotalBand({ label, amount }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
      <span className="text-sm font-semibold text-[#6E4A1C]">{label}</span>
      <span className="text-lg font-semibold tabular-nums text-foreground">{formatINR(amount)}</span>
    </div>
  );
}

function PickCheck({ on }) {
  return (
    <span className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
      on ? 'bg-primary text-primary-foreground' : 'shadow-[inset_0_0_0_1.5px_#E6DCD7]'
    }`}>
      {on && <Check size={12} strokeWidth={3} aria-hidden="true" />}
    </span>
  );
}

/** Total and submit pinned to the bottom of the screen, so long lists never push them out of reach. */
function ActionBar({ children }) {
  return (
    <div className="glass-strong sticky bottom-3 z-10 flex flex-col gap-2.5 rounded-2xl p-3 md:flex-row md:items-center">
      {children}
    </div>
  );
}

function NoCustomerNote({ children }) {
  return (
    <p className="rounded-2xl bg-[#FAF7F5] px-3 py-6 text-center text-sm text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      {children}
    </p>
  );
}

function getErrorMessage(error) {
  return (
    error?.response?.data?.Message ??
    error?.response?.data?.message ??
    error?.message ??
    'Something went wrong.'
  );
}

function FormField({ label, required, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label} {required && <span className="text-destructive">*</span>}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error.message}</p>}
    </div>
  );
}
const SOLD_ITEM_TRANSACTION_TYPE = { RETURN: 1, EXCHANGE: 2, BUYBACK: 2 };

const SOLD_ITEM_FLOWS = {
  return: {
    documentTypeId: APP_CONFIG.DOCUMENT_TYPES.RETURN,
    transactionType: SOLD_ITEM_TRANSACTION_TYPE.RETURN,
    interstoreTransactionType: APP_CONFIG.INTERSTORE_RETURN_TRANSACTION_TYPE.RETURN,
    priceItems:     calculateReturnItems,
    modeLabel:      'Return for Refund',
    modeHint:       'Customer wants a refund for a previous purchase',
    modeIcon:       RotateCcw,
    itemsLabel:     'Items Being Returned',
    emptyTitle:     'No purchases found for this customer.',
    emptyHint:      'Only previously sold items can be returned.',
    totalLabel:     'Total Return Amount',
    submitLabel:    'Submit Return',
    busyLabel:      'Processing Return…',
    allowBackdatedEntry: false,
  },
  // Confirmed live 2026-10-16: this tenant has no separate Credit Note
  // document type in OrnaVerse — CreditNote/Retrieve on a real existing
  // "credit note" returns a full POS Return entity (document_id 55, same as
  // Return's own documentTypeId), complete with real line_items/item BOM. A
  // flat amount-only form sent to CreditNote/Create 500s because the
  // endpoint expects exactly the same item-level shape Return/Create does —
  // so Credit Note is wired as a sibling of Return here (same item picker,
  // same pricing — a credit note is a 1:1 reversal just like a return),
  // only swapping in the Credit Note Create/Post mutations and endpoint.
  creditNote: {
    documentTypeId: APP_CONFIG.DOCUMENT_TYPES.CREDIT_NOTE,
    transactionType: SOLD_ITEM_TRANSACTION_TYPE.RETURN,
    interstoreTransactionType: APP_CONFIG.INTERSTORE_RETURN_TRANSACTION_TYPE.RETURN,
    priceItems:     calculateReturnItems,
    modeLabel:      'Issue Credit Note',
    modeHint:       'Credit the customer for a previous purchase, no refund paid out',
    modeIcon:       FileText,
    itemsLabel:     'Items Being Credited',
    emptyTitle:     'No purchases found for this customer.',
    emptyHint:      'Only previously sold items can be credited.',
    totalLabel:     'Total Credit Amount',
    submitLabel:    'Issue Credit Note',
    busyLabel:      'Processing Credit Note…',
    allowBackdatedEntry: false,
  },
  buyback: {
    documentTypeId: APP_CONFIG.DOCUMENT_TYPES.BUYBACK,
    transactionType: SOLD_ITEM_TRANSACTION_TYPE.BUYBACK,
    interstoreTransactionType: APP_CONFIG.INTERSTORE_RETURN_TRANSACTION_TYPE.BUYBACK,
    priceItems:     calculateBuybackItems,
    modeLabel:      'Buy Back Item',
    modeHint:       'We purchase the item back from the customer',
    modeIcon:       ShoppingBag,
    itemsLabel:     'Items Being Bought Back',
    emptyTitle:     'No purchases found for this customer.',
    emptyHint:      'Buy Back here covers pieces this store previously sold.',
    totalLabel:     'Total Buy Back Amount',
    submitLabel:    'Submit Buy Back',
    busyLabel:      'Processing Buy Back…',
    allowBackdatedEntry: true,
  },
  exchange: {
    documentTypeId: APP_CONFIG.DOCUMENT_TYPES.EXCHANGE,
    transactionType: SOLD_ITEM_TRANSACTION_TYPE.EXCHANGE,
    interstoreTransactionType: APP_CONFIG.INTERSTORE_RETURN_TRANSACTION_TYPE.EXCHANGE,
    priceItems:     calculateExchangeItems,
    modeLabel:      'Lifetime Exchange',
    modeHint:       'Exchange a Lucira piece for its current value towards a new one',
    modeIcon:       ArrowLeftRight,
    itemsLabel:     'Items Being Exchanged',
    emptyTitle:     'No purchases found for this customer.',
    emptyHint:      'Only previously sold pieces can be exchanged.',
    totalLabel:     'Exchange Credit',
    submitLabel:    'Submit Exchange',
    busyLabel:      'Processing Exchange…',
    allowBackdatedEntry: true,
    helperText: 'This raises store credit for the customer. Ring up the replacement piece as a normal sale and pay with that credit.',
  },
};

const soldItemFlowSchema = z.object({
  document_date: z.string().min(1, 'Required'),
  selected_keys: z.array(z.string()).min(1, 'Select at least one item'),
});
const soldItemKey = (row) => `${row.document_no ?? ''}#${row.item_line_no ?? ''}`;

function ManualRateEditor({ line, previewLine, edits, onChange, isUpdating }) {
  const components = line.item_components ?? [];
  if (!components.length) return null;
  return (
    <div className="ml-3 flex flex-col gap-2 rounded-2xl bg-[#FAF7F5] p-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <p className="text-xs font-medium text-muted-foreground">
        Edit rates {isUpdating && <span className="font-normal">· recalculating…</span>}
      </p>
      {components.map((c, i) => {
        const named = (v) => (v && v !== 'NA' ? v : null);
        const label = (c.purity > 0
          ? [named(c.item_group_name), named(c.karat_name)].filter(Boolean).join(' ')
          : named(c.type_name) ?? named(c.item_group_name) ?? named(c.item_code)) || `Component ${i + 1}`;
        return (
          <div key={`${i}-${c.rate}`} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-xs text-foreground">
              {label}
              <span className="text-muted-foreground"> · {c.weight ?? 0} {c.purity > 0 ? 'g' : 'ct'}</span>
              <span className="block text-muted-foreground tabular-nums">{formatINR(previewLine.item_components?.[i]?.amount ?? c.amount ?? 0)}</span>
            </span>
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              aria-label={`Rate for ${label}`}
              className="h-9 w-32 rounded-lg bg-white text-right tabular-nums"
              defaultValue={edits[i] ?? c.rate ?? ''}
              onBlur={(e) => onChange(i, Number(e.target.value) === c.rate ? '' : e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
}

function SoldItemFlowForm({ flow, onDone }) {
  const [mode, setMode] = useState(flow);
  const config         = SOLD_ITEM_FLOWS[mode];
  const storeId        = useSelector(selectActiveStoreId);
  const customerId     = useSelector(selectCartCustomerId);
  const customerName   = useSelector(selectCartCustomerName);
  const headerConfig   = useOrderHeaderConfig(config.documentTypeId);
  // Same list OrnaVerse's own Sold Item picker shows: no client-side filtering (return window, gifts, etc.).
  const { soldItems, isLoading: soldLoading, isError: soldError, refetch: refetchSold } =
    useSoldItems(customerId, config.transactionType);

  // PRICE PREVIEW (2026-10-05, reported live: "buyback and exchange price in
  // POS is different and on ornaverse is different"). Root cause: Buyback
  // and Exchange each carry a real OrnaVerse policy (Services/Costing/
  // Policy/List, policy_code "BuyBack"/"Exchange") that revalues each
  // component — on this tenant 90% stone / 100% metal / 0% making charges
  // for BuyBack, 100% stone / 100% metal / 0% making charges (no tax) for
  // Exchange — which SetBuybackItems/SetExchangeItems already applies
  // server-side (confirmed live: diamond rate came back at exactly 0.9× the
  // original sale's rate). The Create payload was always built from that
  // real priced response, so the CREATED document was always correct — but
  // this picker and the running total were showing the raw original sale's
  // net_amount, which doesn't match what actually gets charged/credited.
  // Return needs no such preview — confirmed live its priced net_amount
  // always equals the raw sale net_amount (a return reverses the sale 1:1).
  const needsPricePreview = mode !== 'return' && mode !== 'creditNote';
  const pricePreview = useQuery({
    queryKey: ['transactions', 'sold-items-price-preview', mode, storeId, soldItems.map(soldItemKey)],
    queryFn: () => config.priceItems({ items: soldItems, documentDate: resolveDocumentDateTime(todayDateString()) }),
    enabled: needsPricePreview && soldItems.length > 0,
    staleTime: APP_CONFIG.STALE_TIME.STOCK,
  });
  const pricedByKey = new Map((pricePreview.data ?? []).map((row) => [soldItemKey(row), row]));

  // Manual component rates, as OrnaVerse allows for operators with AllowManualRates: { [itemKey]: { [componentIndex]: rate } }.
  const canEditRates = useCanEditManualRates();
  const [rateEdits, setRateEdits] = useState({});
  const baseLineFor = (row) => pricedByKey.get(soldItemKey(row)) ?? row;
  const editedRows = soldItems.filter((r) => Object.keys(rateEdits[soldItemKey(r)] ?? {}).length > 0);
  const editedPreview = useQuery({
    queryKey: ['transactions', 'manual-rate-preview', mode, rateEdits, editedRows.map(soldItemKey)],
    queryFn: async () => Object.fromEntries(await Promise.all(editedRows.map(async (r) => [
      soldItemKey(r),
      await applyManualRates({ line: baseLineFor(r), rates: rateEdits[soldItemKey(r)], documentId: config.documentTypeId }),
    ]))),
    enabled: editedRows.length > 0 && (!needsPricePreview || pricePreview.isSuccess),
  });
  const setComponentRate = (row, index, value) => setRateEdits((prev) => {
    const key = soldItemKey(row);
    const next = { ...(prev[key] ?? {}) };
    if (value === '' || value == null || Number.isNaN(Number(value))) delete next[index];
    else next[index] = Number(value);
    return { ...prev, [key]: next };
  });

  const displayAmountFor = (row) =>
    editedPreview.data?.[soldItemKey(row)]?.net_amount
      ?? (needsPricePreview ? (pricedByKey.get(soldItemKey(row))?.net_amount ?? row.net_amount) : row.net_amount);

  const createReturnDoc     = useCreateReturn({ onSuccess: () => {} });
  const postReturnDoc       = usePostReturn();
  const createBuybackDoc    = useCreateBuyback({ onSuccess: () => {} });
  const postBuybackDoc      = usePostBuyback();
  const createExchangeDoc   = useCreateExchange({ onSuccess: () => {} });
  const postExchangeDoc     = usePostExchange();
  const createCreditNoteDoc = useCreateCreditNote({ onSuccess: () => {} });
  const postCreditNoteDoc   = usePostCreditNote();
  const byMode = {
    return:     { create: createReturnDoc,     post: postReturnDoc },
    buyback:    { create: createBuybackDoc,    post: postBuybackDoc },
    exchange:   { create: createExchangeDoc,   post: postExchangeDoc },
    creditNote: { create: createCreditNoteDoc, post: postCreditNoteDoc },
  };
  const createDoc = byMode[mode].create;
  const postDoc   = byMode[mode].post;
  const [isPricing, setIsPricing] = useState(false);

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm({
    resolver: zodResolver(soldItemFlowSchema),
    defaultValues: { document_date: todayDateString(), selected_keys: [] },
  });

  const selectedKeys = watch('selected_keys');
  const selectedRows = soldItems.filter((r) => selectedKeys.includes(soldItemKey(r)));
  const isCrossStore = (row) => row.company_id != null && row.company_id !== storeId;
  const crossStoreRows = selectedRows.filter(isCrossStore);
  const sameStoreRows  = selectedRows.filter((r) => !isCrossStore(r));
  const [photosByKey, setPhotosByKey] = useState({});
  const setPhotoForRow = (row, file) =>
    setPhotosByKey((prev) => ({ ...prev, [soldItemKey(row)]: file }));

  const toggleItem = (row) => {
    const key = soldItemKey(row);
    setValue(
      'selected_keys',
      selectedKeys.includes(key)
        ? selectedKeys.filter((k) => k !== key)
        : [...selectedKeys, key],
      { shouldValidate: true },
    );
  };

  const onSubmit = async (data) => {
    if (!customerId) return toast.error('Assign a customer to the session first.');
    const missingPhoto = crossStoreRows.find((row) => !photosByKey[soldItemKey(row)]);
    if (missingPhoto) {
      return toast.error('Attach a photo for every item bought at a different store before submitting.');
    }
    if (sameStoreRows.length > 0 && !headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      return toast.error(
        headerConfig.isConfigMissing
          ? "This document type isn't set up for your store yet — contact OrnaVerse support."
          : headerConfig.isError
            ? 'Store configuration failed to load — retrying now, try again in a moment.'
            : 'Store configuration is still loading — try again in a moment.'
      );
    }
    try {
      setIsPricing(true);
      if (crossStoreRows.length > 0) {
        const rowsByOrigin = new Map();
        for (const row of crossStoreRows) {
          const list = rowsByOrigin.get(row.company_id) ?? [];
          list.push(row);
          rowsByOrigin.set(row.company_id, list);
        }
        for (const [originCompanyId, rows] of rowsByOrigin) {
          const pricedLines = await calculateInterstoreReturnItems({
            items: rows,
            documentDate: resolveDocumentDateTime(data.document_date),
          });
          if (pricedLines.length !== rows.length) {
            throw new Error('Could not price one or more items bought at a different store.');
          }
          const lineItems = pricedLines.map((line, i) => mapReturnLineToInterstoreReturnLine(line, i + 1));
          await createInterstoreReturnWithPhotos({
            partyId: customerId, partyName: customerName,
            originCompanyId, receivingCompanyId: storeId,
            documentDate: resolveDocumentDateTime(data.document_date).toISOString(),
            transactionType: config.interstoreTransactionType,
            lineItems,
            photosByLineIndex: rows.map((row) => photosByKey[soldItemKey(row)]),
            headerConfig: { financialYearId: null, isDocumentNumberEditable: false, numberOfBackdatedDays: 365 },
          });
        }
      }

      if (sameStoreRows.length > 0) {
        const priced = await config.priceItems({
          items: sameStoreRows,
          documentDate: resolveDocumentDateTime(data.document_date),
          isTaxApplicable: headerConfig.isTaxApplicable,
          documentId: config.documentTypeId,
        });
        const line_items = await Promise.all(priced.map((line) => {
          const rates = rateEdits[soldItemKey(line)];
          return rates && Object.keys(rates).length
            ? applyManualRates({ line, rates, documentId: config.documentTypeId })
            : line;
        }));
        if (!line_items.length) throw new Error('Could not price the selected items.');
        const sum = (f) => +line_items.reduce((s, li) => s + (li[f] ?? li[`base_${f}`] ?? 0), 0).toFixed(2);
        const netRaw = sum('net_amount');
        // OrnaVerse's Buyback header carries net as sub_total; Return/Exchange carry the gross.
        const subTotal = config.documentTypeId === APP_CONFIG.DOCUMENT_TYPES.BUYBACK ? netRaw : sum('sub_total');
        const taxAmount = sum('tax_amount');

        const createRes = await createDoc.mutateAsync({
          ...buildTransactionHeaderFields({
            subTotal, taxableAmount: subTotal, taxAmount, netAmount: netRaw, discount: sum('discount'),
            pieces: sum('pieces'), weight: sum('weight'), netWeight: sum('net_weight'),
            customerId, customerName,
            activeStoreId: storeId,
            headerConfig,
            documentTypeId: config.documentTypeId,
            receiptAmount: roundToNearestRupee(netRaw),
            documentDate: resolveDocumentDateTime(data.document_date).toISOString(),
            forReturn: true,
            allowBackdatedEntry: config.allowBackdatedEntry,
          }),
          line_items,
          remark: '',
        });
        const transactionId = createRes?.EntityId;
        if (!transactionId) throw new Error('Creation failed — no EntityId returned.');
        if (!headerConfig.autoPosting) {
          await postDoc.mutateAsync(transactionId);
        }
      }

      setIsPricing(false);
      reset();
      setPhotosByKey({});
      setRateEdits({});
      onDone();
    } catch (err) {
      setIsPricing(false);
      toast.error(getErrorMessage(err));
    }
  };

  const total = selectedRows.reduce((s, r) => s + (displayAmountFor(r) ?? 0), 0);

  const isSubmitting = isPricing || createDoc.isPending || postDoc.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} />
      <div className="flex flex-col gap-3">
        <StepHeader icon={ListChecks} title="What's happening?" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(SOLD_ITEM_FLOWS).map(([key, cfg]) => {
            const ModeIcon = cfg.modeIcon;
            const isActive = key === mode;
            const locked   = selectedRows.length > 0 && !isActive;
            return (
              <button
                type="button"
                key={key}
                disabled={locked}
                onClick={() => setMode(key)}
                aria-pressed={isActive}
                className={`flex min-h-[44px] flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors ${
                  isActive
                    ? PICK_ON
                    : locked
                      ? 'cursor-not-allowed border-[var(--pearl-edge)] bg-white opacity-45'
                      : PICK_OFF
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <span className={`flex size-7 shrink-0 items-center justify-center rounded-full ${isActive ? 'bg-primary text-primary-foreground' : 'brand-coin'}`}>
                    <ModeIcon size={13} aria-hidden="true" />
                  </span>
                  {cfg.modeLabel}
                </span>
                <span className="text-xs leading-snug text-muted-foreground">{cfg.modeHint}</span>
              </button>
            );
          })}
        </div>
        {selectedRows.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Remove the selected items to switch between Return, Exchange and Buy Back.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <StepHeader
          icon={Package}
          done={selectedRows.length > 0}
          title={config.itemsLabel}
          required
          meta={selectedRows.length > 0 && (
            <span className="rounded-full bg-[#F6EEEC] px-2 py-0.5 text-[11px] font-semibold text-primary">{selectedRows.length} selected</span>
          )}
        />
        <p className="text-xs text-muted-foreground">
          Pick from what this customer has purchased — tap to select.
        </p>
        {needsPricePreview && pricePreview.isFetching && (
          <p className="text-xs text-muted-foreground -mt-1">Calculating current {mode === 'buyback' ? 'buy back' : 'exchange'} value…</p>
        )}

        {!customerId ? (
          <NoCustomerNote>Assign a customer to see their purchases.</NoCustomerNote>
        ) : soldLoading ? (
          <InlineLoader className="py-6" label="Loading purchases…" />
        ) : soldError ? (
          <ErrorState className="py-6" title="Couldn't load purchases." onRetry={() => refetchSold()} />
        ) : soldItems.length === 0 ? (
          <EmptyState
            className="border-0 py-6"
            icon={RotateCcw}
            title={config.emptyTitle}
            description={config.emptyHint}
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
            {soldItems.map((row) => {
              const key = soldItemKey(row);
              const isSelected = selectedKeys.includes(key);
              const crossStore = isCrossStore(row);
              return (
                <div key={key} className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => toggleItem(row)}
                    aria-pressed={isSelected}
                    className={`${PICK_TILE} ${isSelected ? PICK_ON : PICK_OFF}`}
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="truncate text-sm font-medium text-foreground">
                        {row.item_name ?? row.item_code ?? `Item ${row.item_line_no}`}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {row.sku} · {row.document_no}
                      </span>
                      {crossStore && (
                        <span className="mt-1 w-fit rounded-full bg-[#F8EBD5] px-2 py-0.5 text-[11px] font-semibold text-[#6F4A1B]">
                          Origin store {row.company_code ?? row.company_name ?? 'different'} · photo required
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold tabular-nums text-foreground">
                        {formatINR(displayAmountFor(row))}
                      </span>
                      <PickCheck on={isSelected} />
                    </div>
                  </button>
                  {isSelected && !crossStore && canEditRates && (
                    <ManualRateEditor
                      line={baseLineFor(row)}
                      previewLine={editedPreview.data?.[key] ?? baseLineFor(row)}
                      edits={rateEdits[key] ?? {}}
                      onChange={(index, value) => setComponentRate(row, index, value)}
                      isUpdating={editedPreview.isFetching}
                    />
                  )}
                  {isSelected && crossStore && (
                    <LinePhotoPicker
                      file={photosByKey[key]}
                      onChange={(file) => setPhotoForRow(row, file)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
        {errors.selected_keys && (
          <p className="text-xs text-destructive">{errors.selected_keys.message}</p>
        )}
      </div>

      {config.helperText && selectedRows.length > 0 && (
        <p className="rounded-2xl bg-[#FDF6EA] px-4 py-3 text-xs leading-relaxed text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]">
          {config.helperText}
        </p>
      )}

      <ActionBar>
      {total > 0 && <div className="md:flex-1"><TotalBand label={config.totalLabel} amount={total} /></div>}
      <Button
        type="submit"
        disabled={
          isSubmitting || !customerId || selectedRows.length === 0 ||
          crossStoreRows.some((row) => !photosByKey[soldItemKey(row)])
        }
        className={`${SUBMIT_CLS} mt-0 md:ml-auto md:w-72`}
      >
        {isSubmitting ? config.busyLabel : config.submitLabel}
      </Button>
      </ActionBar>
    </form>
  );
}

const URD_PICKER_CATEGORIES = [
  { value: URD_CATEGORY.JEWELLERY, label: 'Jewellery' },
  { value: URD_CATEGORY.METAL,     label: 'Metal' },
];

const METAL_TYPE_CONFIGS = {
  urd: {
    pickerMode:  'search',
    createHook:  useCreateURDPurchase,
    postHook:    usePostURDPurchase,
    priceItems:  calculateURDItems,
    submitLabel: 'Submit URD Purchase',
    processingLabel: 'Processing Purchase…',
    documentTypeId: APP_CONFIG.DOCUMENT_TYPES.URD_PURCHASE,
  },
};

function buildMetalLineItemSchema(config) {
  const shape = {
    weight: z.coerce.number().min(0.001, 'Required'),
    purity: z.coerce.number().min(0, 'Required'),
  };
  if (config.pickerMode === 'search') {
    shape.item = z.object({ item_id: z.number() }).nullable()
      .refine((v) => v !== null, { message: 'Select an item' });
    shape.baseRow = z.any();
  }
  return z.object(shape);
}

function buildMetalFormSchema(config) {
  return z.object({
    document_date:   z.string().min(1, 'Required'),
    sales_person_id: z.coerce.number().min(1, 'Select a jewelry consultant'),
    line_items:      z.array(buildMetalLineItemSchema(config)).min(1, 'Add at least one item'),
  });
}

function emptyMetalLineItem(config) {
  const item = { weight: '', purity: '' };
  if (config.pickerMode === 'search') item.item = null;
  return item;
}

function MetalLineItemForm({ type, onDone }) {
  const config = METAL_TYPE_CONFIGS[type];
  const storeId      = useSelector(selectActiveStoreId);
  const customerId   = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);
  const customerMobile = useSelector(selectCartCustomerMobile);
  const { item: urdItem, isLoading: urdItemLoading } = useURDMasterItem('GOLD');
  const headerConfig = useOrderHeaderConfig(config.documentTypeId);

  const create = config.createHook({ onSuccess: () => {} });
  const post   = config.postHook();

  const schema = buildMetalFormSchema(config);

  const { register, handleSubmit, control, watch, getValues, reset, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      document_date: todayDateString(),
      sales_person_id: '',
      line_items: config.pickerMode === 'search' ? [] : [emptyMetalLineItem(config)],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'line_items' });
  const watchedItems = watch('line_items');
  const [showPicker, setShowPicker] = useState(false);
  const [addingItems, setAddingItems] = useState(false);
  const handleAddItems = async (items) => {
    setAddingItems(true);
    try {
      const baseRows = await config.priceItems({
        items, documentDate: resolveDocumentDateTime(getValues('document_date')),
      });
      if (baseRows.length !== items.length) {
        throw new Error('Live pricing failed — the server priced a different number of items than were sent.');
      }
      baseRows.forEach((baseRow, i) => {
        const item = items[i];
        append({
          item, baseRow,
          weight: item.weight || item.net_weight || '',
          purity: item.purity ?? '',
        });
      });
      setShowPicker(false);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAddingItems(false);
    }
  };
  const pricedPreview = watchedItems.map((i) => {
    if (!i.baseRow) return null;
    const weight = Number(i.weight) || 0;
    const purity = Number(i.purity) || 0;
    const pureWeight = +(weight * purity).toFixed(3);
    const amount = +(pureWeight * (i.baseRow.item_rate || 0)).toFixed(2);
    return {
      ...i.baseRow,
      weight, net_weight: weight, purity, pure_weight: pureWeight,
      sub_total: amount, net_amount: amount,
      base_sub_total: amount, base_net_amount: amount,
      taxable_amount: amount, tax_amount: 0, base_tax_amount: 0,
    };
  });
  const total = pricedPreview.reduce((sum, row) => sum + (Number(row?.net_amount) || 0), 0);

  const onSubmit = async (data) => {
    if (!customerId) return toast.error('Assign a customer to the session before submitting.');
    if (config.pickerMode === 'fixed' && !urdItem) {
      return toast.error('URD Gold master item is still loading — try again in a moment.');
    }
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      return toast.error(
        headerConfig.isConfigMissing
          ? "This document type isn't set up for your store yet — contact OrnaVerse support."
          : headerConfig.isError
            ? 'Store configuration failed to load — retrying now, try again in a moment.'
            : 'Store configuration is still loading — try again in a moment.'
      );
    }
    if (pricedPreview.some((row) => !row)) {
      return toast.error('Still finishing pricing for one or more items — try again in a moment.');
    }
    try {
      const salesPersonId = Number(data.sales_person_id);
      const line_items = pricedPreview.map((row) => ({
        ...row,
        party_id:   customerId,
        company_id: storeId,
        location_id: 1,
        is_urd: true,
        is_acknowledged: true,
        type_of_document: 1,
        sales_person_id: salesPersonId,
      }));

      const sum = (f) => +line_items.reduce((s, li) => s + (li[f] ?? li[`base_${f}`] ?? 0), 0).toFixed(2);
      const subTotal  = sum('sub_total');
      const taxAmount = sum('tax_amount');
      const netRaw    = sum('net_amount');
      const totalWeight = sum('weight');
      const { receipt_amount: _unusedReceiptAmount, ...headerFields } = buildTransactionHeaderFields({
        subTotal, taxableAmount: subTotal, taxAmount, netAmount: netRaw, discount: sum('discount'),
        pieces: line_items.length, weight: totalWeight, netWeight: totalWeight,
        customerId, customerName, customerMobile,
        activeStoreId: storeId,
        headerConfig,
        documentTypeId: config.documentTypeId,
        receiptAmount: roundToNearestRupee(netRaw),
        documentDate: resolveDocumentDateTime(data.document_date).toISOString(),
        forReturn: true,
        allowBackdatedEntry: false,
      });
      const payload = {
        ...headerFields,
        sales_person_id: salesPersonId,
        line_items,
      };
      const createRes = await create.mutateAsync(payload);
      const transactionId = createRes?.EntityId;
      if (!transactionId) throw new Error('Creation failed — no EntityId returned.');
      if (!headerConfig.autoPosting) {
        await post.mutateAsync(transactionId);
      }
      reset();
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const isSubmitting = create.isPending || post.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} />

      <div className="flex flex-col gap-2">
        <StepHeader icon={UserCheck} done={!!watch('sales_person_id')} title="Jewelry consultant" required />
        <Controller
          name="sales_person_id"
          control={control}
          render={({ field }) => (
            <SalesPersonSelect
              companyId={storeId}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {errors.sales_person_id && <p className="text-xs text-destructive">{errors.sales_person_id.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <StepHeader icon={Coins} done={fields.length > 0} title="Line items" required />
          {config.pickerMode === 'fixed' && (
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1 rounded-full bg-white px-3.5 text-xs font-semibold"
              onClick={() => append(emptyMetalLineItem(config))}>
              <Plus size={12} /> Add Item
            </Button>
          )}
          {config.pickerMode === 'search' && (
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1 rounded-full bg-white px-3.5 text-xs font-semibold"
              onClick={() => setShowPicker((v) => !v)}>
              <Plus size={12} /> Add Items
            </Button>
          )}
        </div>

        {config.pickerMode === 'search' && showPicker && (
          <div className="rounded-2xl bg-[#FAF7F5] p-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            {addingItems ? (
              <p className="text-xs text-muted-foreground">Fetching prices for selected items…</p>
            ) : (
              <ItemSearchPicker
                multiple
                onAdd={handleAddItems}
                useSearch={useURDItemSearch}
                categories={URD_PICKER_CATEGORIES}
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {fields.map((field, index) => (
          <div key={field.id} className="app-tile flex flex-col gap-3 rounded-2xl p-3.5">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#F6EEEC] px-2.5 py-0.5 text-[11px] font-semibold text-primary">Item {index + 1}</span>
              <RemoveLineItemButton onClick={() => remove(index)} />
            </div>

            {config.pickerMode === 'search' && (
              <div className="rounded-xl bg-[#FAF7F5] px-3 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                <p className="font-medium text-foreground">
                  {watchedItems[index]?.item?.item_name || watchedItems[index]?.item?.item_code}
                </p>
                <p className="text-xs text-muted-foreground">{watchedItems[index]?.item?.item_code}</p>
              </div>
            )}

            {config.pickerMode === 'fixed' && (
              <div className="rounded-xl bg-[#FAF7F5] px-3 py-2.5 text-sm shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                {urdItemLoading ? (
                  <p className="text-muted-foreground">Loading URD Gold item…</p>
                ) : urdItem ? (
                  <>
                    <p className="font-medium text-foreground">{urdItem.item_name}</p>
                    <p className="text-xs text-muted-foreground">{urdItem.item_code} · fixed item used for every old-gold purchase</p>
                  </>
                ) : (
                  <p className="text-destructive">Could not load the URD Gold master item.</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <FormField label="Weight (g)" required error={errors.line_items?.[index]?.weight}>
                <Input type="number" inputMode="decimal" step="0.001" {...register(`line_items.${index}.weight`)} className={`${INPUT_CLS} text-sm`} />
              </FormField>
              <FormField label="Purity" required error={errors.line_items?.[index]?.purity}>
                <Input type="number" inputMode="decimal" step="0.01" placeholder="e.g. 0.75" {...register(`line_items.${index}.purity`)} className={`${INPUT_CLS} text-sm`} />
              </FormField>
              
              <div className="flex flex-col justify-end gap-1 rounded-xl bg-[#FAF7F5] px-3 py-2 text-sm shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                <span className="text-xs text-muted-foreground">Rate (₹/g)</span>
                <span className="font-medium text-foreground">
                  {pricedPreview[index] ? formatINR(pricedPreview[index].item_rate) : '—'}
                </span>
              </div>
              <div className="flex flex-col justify-end gap-1 rounded-xl bg-[#FAF7F5] px-3 py-2 text-sm shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                <span className="text-xs text-muted-foreground">Amount (₹)</span>
                <span className="font-medium text-foreground">
                  {pricedPreview[index] ? formatINR(pricedPreview[index].net_amount) : '—'}
                </span>
              </div>
            </div>
          </div>
        ))}
        </div>
      </div>

      <ActionBar>
        {total > 0 && <div className="md:flex-1"><TotalBand label="Total" amount={total} /></div>}
        <Button type="submit" disabled={isSubmitting || !customerId} className={`${SUBMIT_CLS} mt-0 md:ml-auto md:w-72`}>
          {isSubmitting ? config.processingLabel : config.submitLabel}
        </Button>
      </ActionBar>
    </form>
  );
}

const refundSchema = z.object({
  document_date: z.string().min(1, 'Required'),
  credit_keys:   z.array(z.number()).min(1, 'Select at least one credit to refund'),
});

function RefundNewForm({ onDone }) {
  const storeId      = useSelector(selectActiveStoreId);
  const customerId   = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);
  const {
    paymentModes, isLoading: modesLoading, isError: modesError, refetch: refetchModes,
  } = usePaymentModesForRefund();
  const headerConfig = useOrderHeaderConfig(APP_CONFIG.DOCUMENT_TYPES.REFUND);
  const { credits, isLoading: creditsLoading, isError: creditsError, refetch: refetchCredits } =
    useCustomerCredits(customerId);

  const [payments, setPayments] = useState([]);
  const create = useCreateRefund({ onSuccess: () => onDone() });

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm({
    resolver: zodResolver(refundSchema),
    defaultValues: { document_date: todayDateString(), credit_keys: [] },
  });

  const creditKeys = watch('credit_keys');
  const selectedCredits = credits.filter((c) => creditKeys.includes(c.transaction_id));
  const total = +selectedCredits.reduce((s, c) => s + (c.amount ?? 0), 0).toFixed(2);

  const toggleCredit = (credit) => {
    const id = credit.transaction_id;
    setValue(
      'credit_keys',
      creditKeys.includes(id) ? creditKeys.filter((k) => k !== id) : [...creditKeys, id],
      { shouldValidate: true },
    );
  };

  const onSubmit = async (data) => {
    if (!customerId) return toast.error('Assign a customer to the session before submitting.');
    const paymentError = validatePayments(payments, { amountDue: total, requireBank: false, label: 'the total credit' });
    if (paymentError) return toast.error(paymentError);
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      return toast.error(
        headerConfig.isConfigMissing
          ? "This document type isn't set up for your store yet — contact OrnaVerse support."
          : headerConfig.isError
            ? 'Store configuration failed to load — retrying now, try again in a moment.'
            : 'Store configuration is still loading — try again in a moment.'
      );
    }
    try {
      await create.mutateAsync({
        partyId: customerId,
        partyName: customerName,
        activeStoreId: storeId,
        financialYearId: headerConfig.financialYearId,
        documentDate: resolveDocumentDateTime(data.document_date).toISOString(),
        credits: selectedCredits.map((credit) => ({ credit, amount: credit.amount })),
        // OrnaVerse's Refund has no bank account: each payout books to the mode's own ledger.
        payments: payments.map((p) => {
          const mode = paymentModes.find((m) => m.modeId === p.modeId);
          return {
            modeId:   p.modeId,
            ledgerId: mode?.ledgerId ?? null,
            amount:   Number(p.amount),
            refNo:    p.refNo?.trim() || undefined,
            modeName: p.modeName ?? mode?.modeName,
            modeCode: p.modeCode ?? mode?.modeCode,
            modeType: p.modeType ?? mode?.modeType,
          };
        }),
      });
      reset();
      setPayments([]);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const isSubmitting = create.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} />

      <div className="flex flex-col gap-2">
        <StepHeader icon={Wallet} done={selectedCredits.length > 0} title="Credit to refund" required />
        <p className="text-xs text-muted-foreground">
          A refund pays out credit from a return, exchange or buy back.
        </p>

        {!customerId ? (
          <NoCustomerNote>Assign a customer to see their credit.</NoCustomerNote>
        ) : creditsLoading ? (
          <InlineLoader className="py-6" label="Loading credit…" />
        ) : creditsError ? (
          <ErrorState className="py-6" title="Couldn't load credit." onRetry={() => refetchCredits()} />
        ) : credits.length === 0 ? (
          <EmptyState
            className="border-0 py-6"
            icon={CreditCard}
            title="No outstanding credit."
            description="Raise a return, exchange or buy back first — a refund settles the credit it creates."
          />
        ) : (
          <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 2xl:grid-cols-3">
            {credits.map((c) => {
              const isSelected = creditKeys.includes(c.transaction_id);
              return (
                <button
                  type="button"
                  key={c.transaction_id}
                  onClick={() => toggleCredit(c)}
                  aria-pressed={isSelected}
                  className={`${PICK_TILE} ${isSelected ? PICK_ON : PICK_OFF}`}
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="truncate text-sm font-medium text-foreground">{c.document_no}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {c.document_name} · {formatDate(c.document_date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {formatINR(c.amount)}
                    </span>
                    <PickCheck on={isSelected} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {errors.credit_keys && <p className="text-xs text-destructive">{errors.credit_keys.message}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <StepHeader icon={CreditCard} done={payments.length > 0} title="Paid out by" required />
        {/* The payment section treats custom modes as already loaded, so loading and a failed
            fetch are shown here — otherwise both read as "No payment modes available". */}
        {modesLoading ? (
          <InlineLoader className="py-4" label="Loading refund payment modes…" />
        ) : modesError ? (
          <ErrorState
            className="rounded-2xl bg-[#FDF3F1] py-5 shadow-[inset_0_0_0_1px_#F0CFCB]"
            title="Couldn't load refund payment modes from OrnaVerse."
            onRetry={() => refetchModes()}
          />
        ) : (
        <CheckoutPaymentSection
          bare
          hideHelpers
          allowPartial={false}
          amountDue={total}
          onChange={setPayments}
          partyId={customerId}
          storeId={storeId}
          customModes={paymentModes}
          isPayout
        />
        )}
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-[#FDF6EA] px-3.5 py-3 text-xs leading-relaxed text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(201,162,107,0.35)]">
        <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
        The selected credit(s) may still show as outstanding after this — OrnaVerse
        doesn&apos;t reliably mark them settled yet. Track paid-out refunds manually
        until that&apos;s confirmed fixed.
      </p>

      <ActionBar>
        {total > 0 && <div className="md:flex-1"><TotalBand label="Total refund" amount={total} /></div>}
        <Button
          type="submit"
          disabled={isSubmitting || !customerId || selectedCredits.length === 0 || !payments.length}
          className={`${SUBMIT_CLS} mt-0 md:ml-auto md:w-72`}
        >
          {isSubmitting ? 'Processing Refund…' : 'Submit Refund'}
        </Button>
      </ActionBar>

    </form>
  );
}

const advanceReceiptSchema = z.object({
  document_date: z.string().min(1, 'Required'),
  amount:        z.coerce.number().min(1, 'Enter an amount'),
  narration:     z.string().optional(),
});

function AdvanceReceiptNewForm({ onDone }) {
  const storeId      = useSelector(selectActiveStoreId);
  const customerId   = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);
  const headerConfig = useOrderHeaderConfig(APP_CONFIG.DOCUMENT_TYPES.POS_RECEIPT);
  const [payments, setPayments] = useState([]);

  const create = useCreateAdvanceReceipt({ onSuccess: () => onDone() });

  const { register, handleSubmit, watch, reset, formState: { errors } } = useForm({
    resolver: zodResolver(advanceReceiptSchema),
    defaultValues: { document_date: todayDateString(), amount: '', narration: '' },
  });

  const watchAmount = watch('amount');

  const onSubmit = async (data) => {
    if (!customerId) return toast.error('Assign a customer to the session before submitting.');
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      return toast.error(
        headerConfig.isConfigMissing
          ? "This document type isn't set up for your store yet — contact OrnaVerse support."
          : headerConfig.isError
            ? 'Store configuration failed to load — retrying now, try again in a moment.'
            : 'Store configuration is still loading — try again in a moment.'
      );
    }
    const paymentError = validatePayments(payments, { amountDue: Number(data.amount), label: 'the advance amount' });
    if (paymentError) return toast.error(paymentError);
    try {
      const reused = await findReusedPaymentRefs(customerId, payments);
      if (reused.length) {
        const [first] = reused;
        return toast.error(`Reference ${first.refNo} is already on advance receipt ${first.documentNo} for this customer — this payment is already booked.`);
      }
      await create.mutateAsync({
        partyId: customerId,
        activeStoreId: storeId,
        financialYearId: headerConfig.financialYearId,
        ledgerId: headerConfig.ledgerId,
        numberOfBackdatedDays: headerConfig.numberOfBackdatedDays,
        documentDate: resolveDocumentDateTime(data.document_date).toISOString(),
        narration: data.narration?.trim(),
        payments,
      });
      reset();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const isSubmitting = create.isPending;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} />
      <p className="text-xs text-muted-foreground -mt-2">
        Book a customer prepayment here. It&apos;s available as credit on their next invoice or order.
      </p>

      <FormField label="Advance Amount (₹)" required error={errors.amount}>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
          <Input type="number" step="0.01" min="0" inputMode="decimal" placeholder="0" className={`${INPUT_CLS} pl-7`} {...register('amount')} />
        </div>
      </FormField>

      <div className="flex flex-col gap-2">
        <StepHeader icon={CreditCard} done={payments.length > 0} title="Payment mode" required />
        <CheckoutPaymentSection
          bare={true}
          hideHelpers={true}
          allowPartial={false}
          amountDue={Number(watchAmount) || 0}
          onChange={setPayments}
          partyId={customerId}
          storeId={storeId}
        />
      </div>

      <FormField label="Narration">
        <Input className="h-11 rounded-xl bg-white" placeholder="Optional note" {...register('narration')} />
      </FormField>

      <Button type="submit" disabled={isSubmitting || !customerId} className={SUBMIT_CLS}>
        {isSubmitting ? 'Processing Advance Receipt…' : 'Submit Advance Receipt'}
      </Button>
    </form>
  );
}

function TransactionRow({ item, onSelect, amountLabel }) {
  return (
    <DocumentCard
      onSelect={() => onSelect(item)}
      docNo={item.documentNo ?? `#${item.transactionId}`}
      status={item.status ? <PaymentStatusBadge status={item.status} size="sm" /> : null}
      customerName={item.customerName ?? 'Unknown customer'}
      date={item.documentDate}
      amountLabel={amountLabel}
      amount={item.amount}
    />
  );
}


function TransactionList({ hook: useHook, emptyMessage, type, icon: TabIcon, amountLabel }) {
  const [skip, setSkip]         = useState(0);
  const [selected, setSelected] = useState(null);
  const [showOnlyCustomer, setShowOnlyCustomer] = useState(false);
  const customerId   = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);
  const isAttached   = !!customerId;

  const { items: allItems, totalCount, take, isLoading, isFetching, isError, refetch } = useHook({ skip });

  const items = showOnlyCustomer && isAttached
    ? allItems.filter((item) => item.customerId === customerId)
    : allItems;

  const totalPages  = Math.max(1, Math.ceil(totalCount / take));
  const currentPage = Math.floor(skip / take) + 1;

  const handlePrev = useCallback(() => setSkip((s) => Math.max(0, s - take)), [take]);
  const handleNext = useCallback(() => setSkip((s) => s + take), [take]);

  if (isLoading) return <ListRowsSkeleton rows={5} lines={3} />;

  if (isError) return (
    <ErrorState className="app-card rounded-3xl py-12" title="Failed to load transactions." onRetry={() => refetch()} />
  );

  return (
    <>
      {isAttached && (
        <label className="app-card flex h-12 w-full items-center justify-between gap-3 rounded-2xl px-4">
          <span className="text-sm font-medium text-foreground truncate">
            Show only {customerName ?? 'this customer'}&apos;s transactions
          </span>
          <Switch checked={showOnlyCustomer} onCheckedChange={setShowOnlyCustomer} />
        </label>
      )}

      {!items.length ? (
        <EmptyState
          className="app-card rounded-3xl border-0 py-14"
          icon={TabIcon ?? FileText}
          title={showOnlyCustomer && isAttached && allItems.length > 0
            ? `No transactions for ${customerName ?? 'this customer'} on this page.`
            : emptyMessage}
        />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold tabular-nums text-foreground">{totalCount.toLocaleString('en-IN')}</span> total
            </p>
            {isFetching && !isLoading && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Updating…
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {items.map((item) => (
              <TransactionRow key={item.transactionId ?? item.documentNo} item={item} onSelect={setSelected} amountLabel={amountLabel} />
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handlePrev}
                disabled={skip === 0}
                className="h-10 rounded-full bg-white px-4 text-sm font-medium text-primary shadow-[0_0_0_1px_var(--pearl-edge),var(--pearl-shadow)] transition-colors hover:bg-[#FBF8F6] disabled:cursor-not-allowed disabled:opacity-45"
              >
                ← Previous
              </button>
              <p className="text-xs font-medium tabular-nums text-muted-foreground">Page {currentPage} of {totalPages}</p>
              <button
                type="button"
                onClick={handleNext}
                disabled={currentPage >= totalPages}
                className="h-10 rounded-full bg-white px-4 text-sm font-medium text-primary shadow-[0_0_0_1px_var(--pearl-edge),var(--pearl-shadow)] transition-colors hover:bg-[#FBF8F6] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
      {selected && <TransactionDetailSheet transaction={selected} type={type} onClose={() => setSelected(null)} />}
    </>
  );
}

const TABS = [
  { id: 'returns',      label: 'Returns',      icon: RotateCcw,      hook: useReturns,      amountLabel: 'Return value', emptyMessage: 'No return transactions found.',      NewForm: (props) => <SoldItemFlowForm flow="return" {...props} /> },
  // Hidden 2026-12-28: OrnaVerse returns 404 for the refund payment-mode list, so a refund
  // can't be paid out yet. The tab and its form stay here; drop `hidden` to bring it back.
  { id: 'refunds',      hidden: true, label: 'Refunds',      icon: CreditCard,     hook: useRefunds,      amountLabel: 'Refunded', emptyMessage: 'No refund transactions found.',      NewForm: (props) => <RefundNewForm {...props} /> },
  { id: 'credit-notes', label: 'Credit Notes', icon: FileText,       hook: useCreditNotes,  amountLabel: 'Credit value', emptyMessage: 'No credit notes found.',             NewForm: (props) => <SoldItemFlowForm flow="creditNote" {...props} /> },
  { id: 'advance-receipt', label: 'Advance Receipt', icon: Wallet,   hook: useAdvanceReceipts, amountLabel: 'Advance', emptyMessage: 'No advance receipts found.',      NewForm: (props) => <AdvanceReceiptNewForm {...props} /> },
  { id: 'exchange',     label: 'Exchange',     icon: ArrowLeftRight, hook: useExchanges,    amountLabel: 'Exchange credit', emptyMessage: 'No exchange transactions found.',    NewForm: (props) => <SoldItemFlowForm flow="exchange" {...props} /> },
  { id: 'buyback',      label: 'Buyback',      icon: ShoppingBag,    hook: useBuybacks,     amountLabel: 'Buyback value', emptyMessage: 'No buyback transactions found.',     NewForm: (props) => <SoldItemFlowForm flow="buyback" {...props} /> },
  { id: 'urd',          label: 'URD Purchase', icon: Coins,          hook: useURDPurchases, amountLabel: 'Purchase value', emptyMessage: 'No URD purchase transactions found.',NewForm: (props) => <MetalLineItemForm type="urd" {...props} /> },
];
const VISIBLE_TABS = TABS.filter((t) => !t.hidden);

function TransactionsScreen() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialTab = VISIBLE_TABS.find((t) => t.id === searchParams.get('tab'))?.id ?? VISIBLE_TABS[0].id;
  const initialView = searchParams.get('new') === '1' ? 'new' : 'list';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [view, setView]           = useState(initialView); // 'list' | 'new'
  const storeId = useSelector((state) => state.store.activeStoreId);

  const activeTabConfig = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  const handleTabChange = (id) => {
    setActiveTab(id);
    setView('list');
    router.replace(`/transactions?tab=${id}`, { scroll: false });
  };

  const TabIcon = activeTabConfig.icon;

  return (
    <div className="flex flex-col gap-4 p-4 pb-8 md:p-6">
      {!storeId && (
        <EmptyState
          className="app-card rounded-3xl border-0 py-14"
          icon={FileText}
          title="No store selected."
          description="Please switch to a store to view transactions."
        />
      )}

      {storeId && (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 lg:flex-1">
              <PillTabs
                tabs={VISIBLE_TABS}
                value={activeTab}
                onChange={handleTabChange}
                getKey={(t) => t.id}
                scrollable
              />
            </div>
            <div className="flex items-center gap-2 lg:shrink-0">
              {activeTab === 'returns' && view === 'list' && (
                <Button
                  variant="outline"
                  className="h-11 flex-1 gap-1.5 rounded-xl border-(--pearl-edge) bg-white px-4 font-medium shadow-[var(--pearl-shadow)] hover:bg-white lg:flex-none"
                  onClick={() => router.push('/transfers')}
                >
                  <Repeat className="h-4 w-4" /> Interstore Return
                </Button>
              )}
              <Button
                variant={view === 'new' ? 'outline' : 'default'}
                className={`h-11 flex-1 gap-1.5 rounded-xl px-4 font-semibold lg:flex-none ${
                  view === 'new'
                    ? 'border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white'
                    : 'shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]'
                }`}
                onClick={() => setView((v) => (v === 'new' ? 'list' : 'new'))}
              >
                {view === 'new' ? <><X className="h-4 w-4" /> Cancel</> : <><Plus className="h-4 w-4" /> New {activeTabConfig.label}</>}
              </Button>
            </div>
          </div>

          {view === 'list' && (
            <TransactionList
              key={activeTab}
              hook={activeTabConfig.hook}
              emptyMessage={activeTabConfig.emptyMessage}
              type={activeTab}
              icon={activeTabConfig.icon}
              amountLabel={activeTabConfig.amountLabel}
            />
          )}

          {view === 'new' && (
            <div key={`new-${activeTab}`} className="app-card flex w-full flex-col gap-5 rounded-3xl p-4 sm:p-6">
              <div className="flex items-center gap-3 border-b border-(--pearl-edge) pb-4">
                <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full">
                  <TabIcon size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-foreground">New {activeTabConfig.label}</h2>
                  <p className="text-xs text-muted-foreground">Returns, refunds and post-sale activity</p>
                </div>
              </div>
              <activeTabConfig.NewForm onDone={() => setView('list')} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <TransactionsScreen />
    </Suspense>
  );
}
