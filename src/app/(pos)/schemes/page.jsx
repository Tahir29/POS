'use client';

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSelector } from 'react-redux';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { RefreshCw, LayoutGrid, Plus, X, UserCheck, CalendarDays, SlidersHorizontal } from 'lucide-react';

import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';
import { useSchemes }            from '@/hooks/schemes/useSchemes';
import { useSchemeEnrollments }  from '@/hooks/schemes/useSchemeEnrollments';
import { useSchemeReceipt }      from '@/hooks/schemes/useSchemeReceipt';
import { usePaymentModes }       from '@/hooks/checkout/usePaymentModes';
import { useOrderHeaderConfig }  from '@/hooks/checkout/useOrderHeaderConfig';
import { useSchemeMonthlyDetails } from '@/hooks/schemes/useSchemeMonthlyDetails';
import { buildSchemeReceiptPayload } from '@/services/schemeService';
import { validatePayments } from '@/lib/checkout/paymentModeRules';
import { selectActiveStoreId }   from '@/store/slices/storeSlice';
import { selectCartCustomerId, selectCartCustomerName } from '@/store/slices/cartSlice';
import APP_CONFIG from '@/constants/appConfig';
import { todayDateString } from '@/lib/dateUtils';

import SchemeCard  from '@/components/features/schemes/SchemeCard';
import EnrollmentDetailSheet from '@/components/features/schemes/EnrollmentDetailSheet';
import PageLoader  from '@/components/shared/PageLoader';
import BottomSheet from '@/components/shared/BottomSheet';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import CheckoutPaymentSection from '@/components/features/checkout/CheckoutPaymentSection';
import PillTabs    from '@/components/shared/PillTabs';
import { Button }  from '@/components/ui/button';
import { Input }   from '@/components/ui/input';
import { Label }   from '@/components/ui/label';
import { Switch }  from '@/components/ui/switch';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { formatCurrency, formatDate, MONTH_NAMES } from '@/lib/schemeFormat';
import PhoneLink from '@/components/shared/PhoneLink';

const STATUS_STYLES = {
  active:    'bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.22)]',
  completed: 'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25)]',
  inactive:  'bg-[#F1ECEA] text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
  matured:   'bg-[#F8EBD5] text-[#6F4A1B] shadow-[inset_0_0_0_1px_rgba(192,138,62,0.25)]',
  redeemed:  'bg-[#F6EEEC] text-primary shadow-[inset_0_0_0_1px_rgba(90,65,63,0.15)]',
  cancelled: 'bg-[#FAE6E3] text-[#86352E] shadow-[inset_0_0_0_1px_rgba(194,97,90,0.22)]',
  default:   'bg-[#F1ECEA] text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
};

// "Closed" groups every finished enrollment: fully paid, matured or redeemed.
const STATUS_FILTERS = [
  { key: 'all',       label: 'All',       match: () => true },
  { key: 'active',    label: 'Active',    dot: 'bg-[#1F9D5B]', match: (st) => st === 'active' },
  { key: 'closed',    label: 'Closed',    dot: 'bg-[#C08A3E]', match: (st) => st === 'completed' || st === 'matured' || st === 'redeemed' },
  { key: 'cancelled', label: 'Cancelled', dot: 'bg-[#C2615A]', match: (st) => st === 'cancelled' },
];

function initials(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

// Redesign 2026-12-26 (Pearl): enrollment card — number + status, the customer, the
// scheme, a progress bar of instalments paid, the key figures as tiles, and the two
// actions at the foot. Same data and actions as before.
function EnrollmentCard({ enrollment, onDetails, onRecordPayment }) {
  // scheme_display_name reads "HO-SEN-12-26-30 | Vault of dream": number and scheme name.
  const [enrolNo, schemeTitle] = enrollment.schemeName.includes('|')
    ? enrollment.schemeName.split('|').map((p) => p.trim())
    : [null, enrollment.schemeName];
  const total = enrollment.scheduleMonths || enrollment.tenure || 0;
  const paid = enrollment.scheduleMonths ? enrollment.paidMonths : null;
  const pct = paid != null && total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : null;
  const canPay = enrollment.hasPendingInstallment && enrollment.status !== 'cancelled';

  return (
    <div className="app-tile flex flex-col overflow-hidden rounded-3xl">
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-bold tracking-tight text-primary">{enrolNo ?? schemeTitle}</span>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            STATUS_STYLES[enrollment.status] ?? STATUS_STYLES.default
          }`}>
            {enrollment.status}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
            {initials(enrollment.partyName)}
          </span>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[15px] font-semibold leading-tight text-foreground">{enrollment.partyName || '—'}</span>
            {enrollment.mobile && (
              <span className="mt-0.5 truncate text-xs text-muted-foreground"><PhoneLink phone={enrollment.mobile} /></span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {enrolNo && <span className="app-chip-gold">{schemeTitle}</span>}
          <span className="app-chip">{formatCurrency(enrollment.schemeAmount)} × {enrollment.tenure} months</span>
        </div>

        {pct != null && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Instalments paid</span>
              <span className="font-semibold tabular-nums text-foreground">{paid} of {total}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#F1ECEA]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Instalments paid">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,#C9A26B,#A8742F)] transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-[#FAF7F5] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            <p className="text-[11px] text-muted-foreground">Invested</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">{formatCurrency(enrollment.investedAmount)}</p>
          </div>
          <div className="rounded-2xl bg-[#FAF7F5] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            <p className="text-[11px] text-muted-foreground">{enrollment.benefitAmount > 0 ? 'Benefit' : 'Enrolled'}</p>
            <p className={`text-sm font-semibold tabular-nums ${enrollment.benefitAmount > 0 ? 'text-status-in-stock' : 'text-foreground'}`}>
              {enrollment.benefitAmount > 0 ? formatCurrency(enrollment.benefitAmount) : formatDate(enrollment.documentDate)}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          <span className="flex min-w-0 items-center gap-1.5">
            <UserCheck size={12} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
            <span className="truncate">JC: {enrollment.jcName ?? 'Not assigned'}</span>
          </span>
          {enrollment.benefitAmount > 0 && (
            <span className="flex items-center gap-1.5">
              <CalendarDays size={12} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
              Enrolled {formatDate(enrollment.documentDate)}
            </span>
          )}
        </div>
      </div>

      <div className={`grid gap-2 border-t border-(--pearl-edge) bg-[#FBF8F6] p-3 ${canPay ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <Button variant="outline" className="h-10 rounded-xl bg-white" onClick={onDetails}>
          View Details
        </Button>
        {canPay && (
          <Button className="h-10 rounded-xl" onClick={onRecordPayment}>
            Record Payment
          </Button>
        )}
      </div>
    </div>
  );
}

const ALL_JC = 'all';
const NO_JC  = 'none';

const receiptSchema = z.object({
  amount:        z.coerce.number().min(1, 'Enter amount'),
  document_date: z.string().min(1, 'Required'),
  month_ids:     z.array(z.number()).min(1, 'Select at least one month'),
});

function ReceiptSheet({ enrollment, isOpen, onClose }) {
  const storeId = useSelector(selectActiveStoreId);
  const { paymentModes } = usePaymentModes();
  const createReceipt = useSchemeReceipt();
  const headerConfig = useOrderHeaderConfig(APP_CONFIG.DOCUMENT_TYPES.SCHEME_RECEIPT);
  const { data: months = [] } = useSchemeMonthlyDetails(enrollment?.enrollmentId);
  const unpaidMonths = months.filter((m) => !m.isPaid);

  const today = todayDateString();

  const [payments, setPayments] = useState([]);
  const [pendingReceiptData, setPendingReceiptData] = useState(null);
  const [isPaymentConfirmOpen, setIsPaymentConfirmOpen] = useState(false);

  const {
    register, handleSubmit, setValue, reset, watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(receiptSchema),
    defaultValues: {
      amount:        enrollment?.schemeAmount ?? '',
      document_date: today,
      month_ids:     [],
    },
  });

  const selectedMonths = watch('month_ids') || [];
  const enteredAmount = watch('amount');
  const targetAmount = Number(enteredAmount) || 0;

  useEffect(() => {
    if (isOpen && enrollment) {
      reset({
        amount:        enrollment.schemeAmount ?? '',
        document_date: todayDateString(),
        month_ids:     [],
      });
      setPayments([]);
    }
  }, [isOpen, enrollment, reset]);

  const prepareSubmit = (data) => {
    const amount = Number(data.amount);
    const paymentError = validatePayments(payments, { amountDue: amount, label: 'the instalment amount' });
    if (paymentError) return toast.error(paymentError);
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      toast.error(
        headerConfig.isConfigMissing
          ? "This document type isn't set up for your store yet — contact OrnaVerse support."
          : headerConfig.isError
            ? 'Store configuration failed to load — retrying now, try again in a moment.'
            : 'Store configuration is still loading — try again in a moment.'
      );
      return;
    }
    setPendingReceiptData({ ...data, payments });
    setIsPaymentConfirmOpen(true);
  };

  const handlePaymentConfirmed = () => {
    if (pendingReceiptData) submitReceipt(pendingReceiptData);
    setPendingReceiptData(null);
  };
  
  const handlePaymentDeclined = () => {
    setPendingReceiptData(null);
    toast.info('Payment declined — nothing was saved.');
  };

  const submitReceipt = async (data) => {
    const amount = Number(data.amount);
    const receiptPayments = data.payments || payments;
    
    await createReceipt.mutateAsync(buildSchemeReceiptPayload({
      enrollmentId:     enrollment.enrollmentId,
      schemeType:       enrollment.schemeType,
      schemeUniqueCode: enrollment.schemeUniqueCode,
      partyId:          enrollment.partyId,
      partyName:        enrollment.partyName,
      mobile:           enrollment.mobile,
      email:            enrollment.email,
      activeStoreId:    storeId,
      financialYearId:  headerConfig.financialYearId,
      ledgerId:         headerConfig.ledgerId,
      documentDate:     data.document_date,
      monthIds:         data.month_ids,
      amount,
      allowBackdatedEntry:      true,
      numberOfBackdatedDays:    headerConfig.numberOfBackdatedDays,
      isDocumentNumberEditable: headerConfig.isDocumentNumberEditable,
      details: receiptPayments.map((p) => {
        const m = paymentModes.find((x) => x.modeId === p.modeId);
        return {
          modeId:     p.modeId,
          amount:     Number(p.amount) || 0,
          ledgerId:   p.ledgerId ?? m?.ledgerId,
          ledgerName: m?.ledgerName ?? '',
          modeName:   p.modeName ?? m?.modeName ?? '',
          bankPos:    p.bankPosId || undefined,
          refNo:      p.refNo?.trim() || undefined,
        };
      }),
    }));
    reset();
    setPayments([]);
    onClose();
  };

  if (!enrollment) return null;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Record Payment">
      <div className="flex flex-col gap-4">

        {(() => {
          const [enrolNo, ...rest] = String(enrollment.schemeName ?? '').split('|').map((x) => x.trim());
          const schemeTitle = rest.join(' | ');
          return (
            <section className="rates-card">
              <div className="relative z-[1] p-4">
                <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">{enrolNo}</p>
                {enrollment.partyName && (
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{enrollment.partyName}</p>
                )}
                {schemeTitle && (
                  <span className="mt-2 inline-flex max-w-full truncate rounded-full bg-[#F8EBD5] px-2.5 py-1 text-[11px] font-semibold text-[#6F4A1B]">
                    {schemeTitle}
                  </span>
                )}
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Monthly</p>
                    <p className="text-xl font-semibold tracking-tight tabular-nums text-foreground">{formatCurrency(enrollment.schemeAmount)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-muted-foreground">Paid so far</p>
                    <p className="text-base font-semibold tabular-nums text-foreground">{formatCurrency(enrollment.investedAmount)}</p>
                  </div>
                </div>
              </div>
            </section>
          );
        })()}

        <form onSubmit={handleSubmit(prepareSubmit)} className="flex flex-col gap-4">

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rcpt_amount">
              Amount (₹) <span className="text-destructive">*</span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
              <Input
                id="rcpt_amount"
                type="number"
                inputMode="decimal"
                {...register('amount')}
                className="h-11 rounded-xl bg-white pl-7 tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
            </div>
            {errors.amount && <p className="text-xs text-destructive">{errors.amount.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label>Paying For <span className="text-destructive">*</span></Label>
            {unpaidMonths.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Every instalment on this enrollment is already paid.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {unpaidMonths.map((m) => {
                  const isSelected = selectedMonths.includes(m.monthId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        const next = isSelected
                          ? selectedMonths.filter((x) => x !== m.monthId)
                          : [...selectedMonths, m.monthId];
                        setValue('month_ids', next, { shouldValidate: true });
                        if (enrollment?.schemeAmount) {
                          setValue('amount', next.length * Number(enrollment.schemeAmount), { shouldValidate: true });
                        }
                      }}
                      className={`min-h-11 rounded-2xl border px-3.5 py-2 text-sm transition-colors ${
                        isSelected
                          ? 'border-primary bg-[#F6EEEC] text-primary font-semibold'
                          : 'border-[var(--pearl-edge)] bg-white text-foreground hover:bg-[#FBF8F6]'
                      }`}
                    >
                      {MONTH_NAMES[m.monthId] ?? `Month ${m.monthId}`}
                      {m.isOverdue && (
                        <span className="ml-1.5 rounded-full bg-[#FAE6E3] px-1.5 py-0.5 text-[10px] font-semibold text-[#86352E]">overdue</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            {errors.month_ids && <p className="text-xs text-destructive">{errors.month_ids.message}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Label>Payment Mode <span className="text-destructive">*</span></Label>
            <CheckoutPaymentSection
              bare
              hideHelpers
              allowPartial={false}
              amountDue={targetAmount}
              onChange={setPayments}
              partyId={enrollment.partyId}
              partyMobile={enrollment.mobile}
              storeId={storeId}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rcpt_date">Payment Date <span className="text-destructive">*</span></Label>
            <Input id="rcpt_date" type="date" max={today} {...register('document_date')} className="h-11 rounded-xl bg-white" />
            {errors.document_date && <p className="text-xs text-destructive">{errors.document_date.message}</p>}
          </div>

          <Button type="submit" disabled={createReceipt.isPending} className="h-12 rounded-xl text-[15px] font-semibold shadow-[0_8px_20px_-8px_rgba(90,65,63,0.55)]">
            {createReceipt.isPending ? 'Recording…' : 'Record Payment'}
          </Button>
        </form>
      </div>

      {/* Payment-confirmation gate — see prepareSubmit above. */}
      <ConfirmDialog
        isOpen={isPaymentConfirmOpen}
        onOpenChange={setIsPaymentConfirmOpen}
        title="Confirm payment on terminal"
        description={`Has the payment of ${formatCurrency(pendingReceiptData?.amount)} been completed on the payment terminal? Confirming will record this instalment — declining will not save anything.`}
        confirmLabel="Yes, Payment Received"
        cancelLabel="No, Declined"
        confirmVariant="default"
        onConfirm={handlePaymentConfirmed}
        onCancel={handlePaymentDeclined}
      />
    </BottomSheet>
  );
}

function SchemesTab() {
  const { schemes, isLoading, isError, refetch } = useSchemes();

  if (isLoading) return <PageLoader />;

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4 p-6">
        <p className="text-sm text-muted-foreground text-center">Failed to load schemes. Please try again.</p>
        <button onClick={() => refetch()} className="flex items-center gap-2 text-sm font-medium text-primary">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    );
  }

  if (schemes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-3 p-6">
        <LayoutGrid className="w-10 h-10 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground text-center">No schemes available.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {schemes.map((scheme) => (
        <SchemeCard key={scheme.scheme_id} scheme={scheme} />
      ))}
    </div>
  );
}

function getJcOptions(enrollments) {
  const options = [...new Map(
    enrollments.filter((e) => e.jcId != null).map((e) => [String(e.jcId), e.jcName ?? `Employee #${e.jcId}`]),
  )].sort((a, b) => a[1].localeCompare(b[1]));
  return { options, hasUnassigned: enrollments.some((e) => e.jcId == null) };
}

function JcFilterSelect({ value, onChange }) {
  const { data: enrollments = [] } = useSchemeEnrollments();
  const { options, hasUnassigned } = getJcOptions(enrollments);
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-11 w-full rounded-xl bg-white" aria-label="Filter by jewelry consultant">
        <SelectValue placeholder="All consultants" />
      </SelectTrigger>
      <SelectContent className="max-h-64 overflow-y-auto">
        <SelectItem value={ALL_JC}>All consultants</SelectItem>
        {options.map(([id, name]) => (
          <SelectItem key={id} value={id}>{name}</SelectItem>
        ))}
        {hasUnassigned && <SelectItem value={NO_JC}>Not assigned</SelectItem>}
      </SelectContent>
    </Select>
  );
}

const DEFAULT_ENROLLMENT_FILTERS = { status: 'all', jc: ALL_JC, onlyCustomer: false };

function filterEnrollments(list, { status, jc, onlyCustomer }, customerId) {
  const statusMatch = (STATUS_FILTERS.find((f) => f.key === status) ?? STATUS_FILTERS[0]).match;
  return list.filter((e) => {
    if (onlyCustomer && customerId && e.partyId !== customerId) return false;
    if (jc === NO_JC && e.jcId != null) return false;
    if (jc !== ALL_JC && jc !== NO_JC && String(e.jcId) !== jc) return false;
    return statusMatch(e.status);
  });
}

function countActiveFilters(filters, customerId) {
  return (filters.status !== 'all' ? 1 : 0)
    + (filters.jc !== ALL_JC ? 1 : 0)
    + (filters.onlyCustomer && customerId ? 1 : 0);
}

// Redesign 2026-12-26: every enrollment filter lives in one sheet (side sheet on
// tablet/desktop, bottom sheet on phones), like the catalog. Changes are a draft
// until Apply Filters; the sheet remounts on each open so the draft starts fresh.
function EnrollmentFiltersSheet({ isOpen, onClose, applied, onApply, allEnrollments, customerId, customerName }) {
  const [draft, setDraft] = useState(applied);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const draftScope = { ...draft, status: 'all' };
  const scoped = filterEnrollments(allEnrollments, draftScope, customerId);
  const statusCounts = Object.fromEntries(
    STATUS_FILTERS.map((f) => [f.key, scoped.filter((e) => f.match(e.status)).length]),
  );
  const resultCount = filterEnrollments(allEnrollments, draft, customerId).length;

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Filters"
      footerClassName="p-3"
      footer={
        <div className="grid grid-cols-[1fr_2fr] gap-3">
          <Button type="button" variant="outline" className="h-12 rounded-xl bg-white" onClick={() => setDraft(DEFAULT_ENROLLMENT_FILTERS)}>
            Clear All
          </Button>
          <Button
            type="button"
            className="h-12 rounded-xl shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)]"
            onClick={() => { onApply(draft); onClose(); }}
          >
            Apply Filters · {resultCount}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <section className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-foreground">Status</h3>
          <div role="radiogroup" aria-label="Status" className="grid grid-cols-2 gap-2">
            {STATUS_FILTERS.map((f) => {
              const isOn = draft.status === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="radio"
                  aria-checked={isOn}
                  onClick={() => set({ status: f.key })}
                  className={`flex min-h-12 items-center justify-between gap-2 rounded-2xl border px-3.5 text-sm font-medium transition-colors ${
                    isOn
                      ? 'border-primary bg-[#F6EEEC] text-primary'
                      : 'border-[var(--pearl-edge)] bg-white text-foreground hover:bg-[#FBF8F6]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`size-2 shrink-0 rounded-full ${f.dot ?? 'bg-primary/40'}`} aria-hidden="true" />
                    <span className="truncate">{f.label}</span>
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isOn ? 'bg-primary text-primary-foreground' : 'bg-[#F4EFEC] text-muted-foreground'
                  }`}>
                    {statusCounts[f.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-2.5">
          <h3 className="text-sm font-semibold text-foreground">Jewelry consultant</h3>
          <JcFilterSelect value={draft.jc} onChange={(v) => set({ jc: v })} />
        </section>

        {customerId && (
          <section className="flex flex-col gap-2.5">
            <h3 className="text-sm font-semibold text-foreground">Customer</h3>
            <label className="flex min-h-12 items-center justify-between gap-3 rounded-2xl border border-[var(--pearl-edge)] bg-white px-3.5 py-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-foreground">Only {customerName ?? 'this customer'}</span>
                <span className="block text-xs text-muted-foreground">The customer attached in the header</span>
              </span>
              <Switch checked={draft.onlyCustomer} onCheckedChange={(v) => set({ onlyCustomer: v })} />
            </label>
          </section>
        )}
      </div>
    </BottomSheet>
  );
}

function EnrollmentsTab({ filters, onFiltersChange, isFilterOpen, onFilterClose }) {
  const customerId   = useSelector(selectCartCustomerId);
  const customerName = useSelector(selectCartCustomerName);

  const { data: allEnrollments = [], isLoading, isError, refetch } = useSchemeEnrollments();

  const enrollments = filterEnrollments(allEnrollments, filters, customerId);
  const isFiltered  = countActiveFilters(filters, customerId) > 0;
  const jcName = filters.jc === NO_JC
    ? 'Not assigned'
    : getJcOptions(allEnrollments).options.find(([id]) => id === filters.jc)?.[1];
  const appliedChips = [
    filters.status !== 'all' && {
      key: 'status',
      label: STATUS_FILTERS.find((f) => f.key === filters.status)?.label,
      clear: { status: 'all' },
    },
    filters.jc !== ALL_JC && { key: 'jc', label: `JC: ${jcName ?? '—'}`, clear: { jc: ALL_JC } },
    filters.onlyCustomer && customerId && { key: 'cust', label: customerName ?? 'This customer', clear: { onlyCustomer: false } },
  ].filter(Boolean);

  const [receiptTarget, setReceiptTarget] = useState(null);
  const [detailTargetId, setDetailTargetId] = useState(null);
  // Derived (not stored) — so after Mature/Redeem/Close invalidates the
  // 'schemes' query, this sheet picks up the fresh status on the next
  // render instead of keeping a stale snapshot from when it was opened.
  const detailTarget = allEnrollments.find((e) => e.enrollmentId === detailTargetId) ?? null;

  const filterSheet = (
    <EnrollmentFiltersSheet
      key={isFilterOpen ? 'open' : 'closed'}
      isOpen={isFilterOpen}
      onClose={onFilterClose}
      applied={filters}
      onApply={onFiltersChange}
      allEnrollments={allEnrollments}
      customerId={customerId}
      customerName={customerName}
    />
  );

  if (isLoading) {
    return <InlineLoader className="py-16" label="Loading enrollments…" />;
  }

  if (isError) {
    return <ErrorState className="py-16" title="Failed to load enrollments." onRetry={() => refetch()} />;
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      <div className="col-span-full flex flex-wrap items-center gap-2">
        <p className="mr-1 text-sm text-muted-foreground">
          <span className="font-semibold tabular-nums text-foreground">{enrollments.length}</span>
          {' '}enrollment{enrollments.length === 1 ? '' : 's'}{isFiltered ? ' match' : ''}
        </p>
        {appliedChips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={() => onFiltersChange({ ...filters, ...chip.clear })}
            aria-label={`Remove filter ${chip.label}`}
            className="flex h-8 max-w-[14rem] items-center gap-1.5 rounded-full bg-[#F6EEEC] pl-3 pr-2 text-xs font-medium text-primary shadow-[inset_0_0_0_1px_rgba(90,65,63,0.15)] transition-colors hover:bg-[#EFE3E0]"
          >
            <span className="truncate">{chip.label}</span>
            <X size={13} aria-hidden="true" />
          </button>
        ))}
        {appliedChips.length > 1 && (
          <button
            type="button"
            onClick={() => onFiltersChange(DEFAULT_ENROLLMENT_FILTERS)}
            className="h-8 px-2 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {enrollments.length === 0 ? (
        <EmptyState
          className="col-span-full border-0 py-16"
          icon={LayoutGrid}
          title={isFiltered ? 'No enrollments match these filters.' : 'No enrollments found.'}
          action={(
            <Button asChild variant="outline" size="sm">
              <Link href="/schemes/enroll"><Plus size={14} className="mr-1" /> Enroll Now</Link>
            </Button>
          )}
        />
      ) : (
        enrollments.map((enrollment) => (
          <EnrollmentCard
            key={enrollment.enrollmentId}
            enrollment={enrollment}
            onDetails={() => setDetailTargetId(enrollment.enrollmentId)}
            onRecordPayment={() => setReceiptTarget(enrollment)}
          />
        ))
      )}

      {filterSheet}

      <ReceiptSheet
        enrollment={receiptTarget}
        isOpen={!!receiptTarget}
        onClose={() => setReceiptTarget(null)}
      />

      <EnrollmentDetailSheet
        enrollment={detailTarget}
        isOpen={!!detailTarget}
        onClose={() => setDetailTargetId(null)}
      />
    </div>
  );
}

function SchemesScreen() {
  const [activeTab, setActiveTab] = useState('schemes');
  const [filters, setFilters] = useState(DEFAULT_ENROLLMENT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const customerId = useSelector(selectCartCustomerId);
  const filterCount = countActiveFilters(filters, customerId);
  const isEnrollments = activeTab === 'enrollments';

  const TABS = [
    { key: 'schemes',     label: 'Schemes' },
    { key: 'enrollments', label: 'Enrollments' },
  ];

  return (
    <div className={`p-4 md:p-6 md:pb-8 ${isEnrollments ? 'pb-28' : 'pb-8'}`}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-md">
          <PillTabs tabs={TABS} value={activeTab} onChange={setActiveTab} />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:shrink-0">
          {isEnrollments && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsFilterOpen(true)}
              className="hidden h-11 gap-2 rounded-xl border-(--pearl-edge) bg-white px-4 text-sm font-medium text-foreground shadow-[var(--pearl-shadow)] hover:bg-white md:flex"
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              Filters
              {filterCount > 0 && (
                <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">
                  {filterCount}
                </span>
              )}
            </Button>
          )}
          <Button asChild className="h-11 w-full gap-2 rounded-xl shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:w-auto sm:shrink-0">
            <Link href="/schemes/enroll">
              <Plus size={16} /> Enroll Customer
            </Link>
          </Button>
        </div>
      </div>

      {activeTab === 'schemes' && <SchemesTab />}
      {isEnrollments && (
        <EnrollmentsTab
          filters={filters}
          onFiltersChange={setFilters}
          isFilterOpen={isFilterOpen}
          onFilterClose={() => setIsFilterOpen(false)}
        />
      )}

      {/* Phones: floating Filter button, like the catalog. */}
      {isEnrollments && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center md:hidden">
          <button
            type="button"
            onClick={() => setIsFilterOpen(true)}
            className="sidebar-glass pointer-events-auto flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium text-background shadow-[0_14px_32px_-12px_rgba(40,30,28,0.55)] active:bg-white/10"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filter
            {filterCount > 0 && (
              <span className="flex size-5 items-center justify-center rounded-full bg-background text-[11px] font-semibold text-primary tabular-nums">
                {filterCount}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

export default function SchemesPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <SchemesScreen />
    </Suspense>
  );
}