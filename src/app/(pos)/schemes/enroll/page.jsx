'use client';

import { Suspense, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ChevronLeft, Check, UserRound, Sparkles, CalendarDays, UserCheck, HeartHandshake, Receipt,
} from 'lucide-react';

import { useSchemes }        from '@/hooks/schemes/useSchemes';
import { useEnrollCustomer } from '@/hooks/schemes/useEnrollCustomer';
import { useOrderHeaderConfig } from '@/hooks/checkout/useOrderHeaderConfig';
import { buildSchemeMonthlyDetails } from '@/services/schemeService';
import { selectActiveStoreId }   from '@/store/slices/storeSlice';
import {
  selectCartCustomerId,
  selectCartCustomerName,
  selectCartCustomerMobile,
} from '@/store/slices/cartSlice';
import APP_CONFIG from '@/constants/appConfig';
import { todayDateString } from '@/lib/dateUtils';

import { Button } from '@/components/ui/button';
import { Input }  from '@/components/ui/input';
import { Label }  from '@/components/ui/label';
import StepHeader from '@/components/features/checkout/CheckoutStep';
import SalesPersonSelect from '@/components/features/checkout/SalesPersonSelect';
import PageLoader from '@/components/shared/PageLoader';
import CustomerAttachedBanner from '@/components/shared/CustomerAttachedBanner';

// ── Schema ────────────────────────────────────────────────────
const enrollSchema = z.object({
  scheme_id:        z.coerce.number().min(1, 'Select a scheme'),
  scheme_amount:    z.coerce.number().min(1, 'Enter monthly amount'),
  tenure:           z.coerce.number().min(1, 'Enter tenure in months'),
  document_date:    z.string().min(1, 'Required'),
  sales_person_id:  z.coerce.number().min(1, 'Select a jewelry consultant'),
  nominee:          z.string().optional(),
  nominee_age:      z.coerce.number().optional(),
});

// ── Inner screen ──────────────────────────────────────────────
function EnrollScreen() {
  const router         = useRouter();
  const storeId        = useSelector(selectActiveStoreId);
  const customerId     = useSelector(selectCartCustomerId);
  const customerName   = useSelector(selectCartCustomerName);
  const customerMobile = useSelector(selectCartCustomerMobile);

  const { schemes, isLoading: schemesLoading } = useSchemes();
  const enroll = useEnrollCustomer();
  const headerConfig = useOrderHeaderConfig(APP_CONFIG.DOCUMENT_TYPES.SCHEME_ENROLLMENT);

  const today = todayDateString();

  const {
    register, handleSubmit, control, watch, setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(enrollSchema),
    defaultValues: {
      scheme_id:        '',
      scheme_amount:    '',
      tenure:           '',
      document_date:    today,
      sales_person_id:  '',
      nominee:          '',
      nominee_age:      '',
    },
  });

  const watchedSchemeId    = watch('scheme_id');
  const watchedAmount      = watch('scheme_amount');
  const watchedTenure      = watch('tenure');
  const watchedDocumentDate = watch('document_date');
  const selectedScheme  = schemes.find((s) => s.scheme_id === Number(watchedSchemeId));
  const isBelowMinimumAmount = !!selectedScheme
    && selectedScheme.scheme_amount != null
    && Number(watchedAmount) > 0
    && Number(watchedAmount) < selectedScheme.scheme_amount;
  useEffect(() => {
    if (!selectedScheme) return;
    if (selectedScheme.scheme_amount != null) setValue('scheme_amount', selectedScheme.scheme_amount);
    if (selectedScheme.tenure != null)        setValue('tenure', selectedScheme.tenure);
  }, [selectedScheme, setValue]);
  const monthlyPreview = useMemo(() => {
    const amount = Number(watchedAmount);
    const tenure = Number(watchedTenure);
    if (!watchedDocumentDate || !amount || !tenure || tenure < 1) return [];
    return buildSchemeMonthlyDetails(watchedDocumentDate, amount, tenure);
  }, [watchedDocumentDate, watchedAmount, watchedTenure]);

  const onSubmit = async (data) => {
    if (!customerId || !selectedScheme) return;
    if (isBelowMinimumAmount) return;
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

    const schemeAmount = Number(data.scheme_amount);
    const tenure        = Number(data.tenure);

    await enroll.mutateAsync({
      party_id:      customerId,
      party_name:    customerName   ?? undefined,
      mobile:        customerMobile ?? undefined,
      company_id:    storeId,
      scheme_id:     Number(data.scheme_id),
      scheme_amount: schemeAmount,
      tenure:        tenure,
      total_amount:  schemeAmount * tenure,
      document_date: data.document_date,
      scheme_status: 1,
      scheme_monthly_details: buildSchemeMonthlyDetails(data.document_date, schemeAmount, tenure),
      document_id:       APP_CONFIG.DOCUMENT_TYPES.SCHEME_ENROLLMENT,
      financial_year_id: headerConfig.financialYearId ?? undefined,
      currency_id:       APP_CONFIG.CURRENCY.INR_ID,
      exchange_rate:     1,
      user_id: null,
      is_document_number_editable: false,
      sales_person_id: Number(data.sales_person_id),
      scheme_type:   selectedScheme.scheme_type,
      frequency:     selectedScheme.frequency,
      bonus_type:    selectedScheme.bonus_type,
      bonus_value:   selectedScheme.bonus_value,
      use_rules:     selectedScheme.use_rules,
      scheme_bonus_value:     schemeAmount * (selectedScheme.bonus_value ?? 0),
      scheme_code:            selectedScheme.scheme_code,
      max_installment_amount: selectedScheme.max_installment_amount,
      ...(data.nominee    ? { nominee:     data.nominee }               : {}),
      ...(data.nominee_age ? { nominee_age: Number(data.nominee_age) } : {}),
    });

    router.push('/schemes');
  };

  const money = (n) => `${APP_CONFIG.CURRENCY.INR_SYMBOL}${Number(n || 0).toLocaleString('en-IN')}`;
  const planTotal = monthlyPreview.reduce((sum, r) => sum + r.month_amount, 0);
  const submitDisabled = enroll.isPending || !customerId || isBelowMinimumAmount;
  const inputCls = 'h-11 rounded-xl bg-white tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

  // Redesign 2026-12-26 (Pearl): laid out like checkout — the form on the left, the
  // plan summary always in view on the right (a dock below lg). The submit button
  // sits outside <form> and points at it with form="enroll-form"; the logic is unchanged.
  const submitButton = (
    <Button
      type="submit"
      form="enroll-form"
      disabled={submitDisabled}
      className="h-12 w-full rounded-xl text-[15px] font-semibold shadow-[0_8px_20px_-8px_rgba(90,65,63,0.55)]"
    >
      {enroll.isPending ? 'Enrolling…' : 'Confirm Enrollment'}
    </Button>
  );

  const totalBand = (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-3.5 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
      <span className="text-sm font-semibold text-[#6E4A1C]">
        Total{monthlyPreview.length > 0 ? ` · ${monthlyPreview.length} months` : ''}
      </span>
      <span className="text-lg font-semibold tabular-nums text-foreground">{money(planTotal)}</span>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-4 pb-8 md:p-6">

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="Back to Schemes"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-foreground shadow-[0_0_0_1px_var(--pearl-edge),var(--pearl-shadow)] transition-colors hover:bg-[#FBF8F6]"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Enroll in Scheme</h1>
          <p className="text-xs text-muted-foreground">Pick a scheme, set the plan and confirm.</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">

        <form id="enroll-form" onSubmit={handleSubmit(onSubmit)} className="flex min-w-0 flex-col gap-4">

          <section className="app-card flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
            <StepHeader icon={UserRound} done={!!customerId} title="Customer" required />
            <CustomerAttachedBanner
              customerId={customerId}
              customerName={customerName}
              attachedLabel="Enrolling:"
              emptyMessage="Assign a customer from the header before enrolling."
            />
          </section>

          <section className="app-card flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
            <StepHeader icon={Sparkles} done={!!selectedScheme} title="Scheme" required />
            <Controller
              name="scheme_id"
              control={control}
              render={({ field }) => (
                schemesLoading ? (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {[0, 1].map((i) => <div key={i} className="h-[88px] animate-pulse rounded-2xl bg-[#F4EFEC]" />)}
                  </div>
                ) : schemes.length === 0 ? (
                  <p className="rounded-2xl bg-[#FAF7F5] p-3 text-sm text-muted-foreground">No schemes available for this store.</p>
                ) : (
                  <div role="radiogroup" aria-label="Scheme" className="grid max-h-[22rem] gap-2.5 overflow-y-auto p-0.5 sm:grid-cols-2">
                    {schemes.map((sc) => {
                      const isSelected = Number(field.value) === sc.scheme_id;
                      return (
                        <button
                          key={sc.scheme_id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => field.onChange(Number(sc.scheme_id))}
                          className={`flex min-h-11 flex-col gap-2 rounded-2xl border p-3.5 text-left transition-colors ${
                            isSelected
                              ? 'border-[#C9A26B] bg-[linear-gradient(135deg,#FFFCF6,#F6E9D0)] shadow-[0_0_0_1px_#C9A26B]'
                              : 'border-[var(--pearl-edge)] bg-white hover:bg-[#FBF8F6]'
                          }`}
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">{sc.scheme_code}</span>
                            <span className={`flex size-5 shrink-0 items-center justify-center rounded-full ${
                              isSelected ? 'bg-primary text-white' : 'shadow-[inset_0_0_0_1.5px_var(--pearl-edge-warm,#E6DCD7)]'
                            }`}>
                              {isSelected && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                            </span>
                          </span>
                          <span className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                            {sc.scheme_amount != null && (
                              <span className="rounded-full bg-[#F8EBD5] px-2 py-0.5 text-[#6F4A1B]">{money(sc.scheme_amount)}/month</span>
                            )}
                            {sc.tenure != null && (
                              <span className="rounded-full bg-[#F4EFEC] px-2 py-0.5 text-foreground/80">{sc.tenure} months</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )
              )}
            />
            {errors.scheme_id && <p className="text-xs text-destructive">{errors.scheme_id.message}</p>}
            {selectedScheme?.scheme_description && (
              <p className="rounded-2xl bg-[#FAF7F5] p-3 text-xs leading-relaxed text-foreground/80">
                {selectedScheme.scheme_description}
              </p>
            )}
          </section>

          <section className="app-card flex flex-col gap-4 rounded-3xl p-4 sm:p-5">
            <StepHeader
              icon={CalendarDays}
              done={Number(watchedAmount) > 0 && Number(watchedTenure) > 0 && !!watchedDocumentDate && !isBelowMinimumAmount}
              title="Plan details"
              required
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="enroll_amount">Monthly amount <span className="text-destructive">*</span></Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                  <Input
                    id="enroll_amount"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    placeholder="0"
                    {...register('scheme_amount')}
                    className={`${inputCls} pl-7`}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="enroll_tenure">Tenure (months) <span className="text-destructive">*</span></Label>
                <Input
                  id="enroll_tenure"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  placeholder="e.g. 12"
                  {...register('tenure')}
                  className={inputCls}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="enroll_date">Start date <span className="text-destructive">*</span></Label>
                <Input id="enroll_date" type="date" {...register('document_date')} className="h-11 rounded-xl bg-white" max={today} />
              </div>
            </div>
            {(errors.scheme_amount || errors.tenure || errors.document_date || isBelowMinimumAmount) && (
              <div className="flex flex-col gap-1">
                {errors.scheme_amount && <p className="text-xs text-destructive">{errors.scheme_amount.message}</p>}
                {isBelowMinimumAmount && (
                  <p className="text-xs text-destructive">Scheme amount cannot be less than the original scheme amount.</p>
                )}
                {errors.tenure && <p className="text-xs text-destructive">{errors.tenure.message}</p>}
                {errors.document_date && <p className="text-xs text-destructive">{errors.document_date.message}</p>}
              </div>
            )}
          </section>

          <section className="app-card flex flex-col gap-3 rounded-3xl p-4 sm:p-5">
            <StepHeader icon={UserCheck} done={!!watch('sales_person_id')} title="Jewelry consultant" required />
            <Controller
              name="sales_person_id"
              control={control}
              render={({ field }) => (
                <SalesPersonSelect
                  companyId={storeId}
                  placeholder="Select jewelry consultant"
                  value={field.value ? Number(field.value) : null}
                  onChange={field.onChange}
                />
              )}
            />
            {errors.sales_person_id && <p className="text-xs text-destructive">{errors.sales_person_id.message}</p>}
          </section>

          <section className="app-card flex flex-col gap-4 rounded-3xl p-4 sm:p-5">
            <StepHeader
              icon={HeartHandshake}
              title="Nominee"
              meta={<span className="rounded-full bg-[#F4EFEC] px-2 py-0.5 text-[10px] font-medium text-muted-foreground">Optional</span>}
            />
            <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="enroll_nominee">Nominee name</Label>
                <Input id="enroll_nominee" {...register('nominee')} className="h-11 rounded-xl bg-white" placeholder="Full name" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="enroll_nominee_age">Nominee age</Label>
                <Input
                  id="enroll_nominee_age"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  {...register('nominee_age')}
                  className={inputCls}
                  placeholder="Age in years"
                />
              </div>
            </div>
          </section>

          {/* Payment plan inline below lg; the aside shows it on desktop. */}
          {monthlyPreview.length > 0 && (
            <section className="app-card flex flex-col gap-3 rounded-3xl p-4 sm:p-5 lg:hidden">
              <StepHeader icon={Receipt} title="Payment plan" />
              <PlanList rows={monthlyPreview} money={money} />
            </section>
          )}
        </form>

        {/* Desktop summary — always in view. */}
        <aside className="hidden lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-11rem)] lg:flex-col">
          <div className="app-card flex min-h-0 flex-col gap-3 rounded-3xl p-5">
            <StepHeader icon={Receipt} title="Enrollment summary" />
            <section className="rates-card shrink-0">
              <div className="relative z-[1] p-4">
                <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                  {selectedScheme?.scheme_code ?? 'No scheme selected'}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{customerName || 'No customer attached'}</p>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-muted-foreground">Monthly</p>
                    <p className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">{money(watchedAmount)}</p>
                  </div>
                  {Number(watchedTenure) > 0 && (
                    <span className="rounded-full bg-[#F8EBD5] px-2.5 py-1 text-[11px] font-semibold text-[#6F4A1B]">
                      {Number(watchedTenure)} months
                    </span>
                  )}
                </div>
              </div>
            </section>
            {monthlyPreview.length > 0 ? (
              <div className="min-h-0 overflow-y-auto pr-1">
                <PlanList rows={monthlyPreview} money={money} />
              </div>
            ) : (
              <p className="rounded-2xl bg-[#FAF7F5] p-3 text-xs text-muted-foreground">
                The month-by-month plan appears once a scheme, amount and tenure are set.
              </p>
            )}
            {totalBand}
            {submitButton}
          </div>
        </aside>
      </div>

      {/* Phone / tablet dock. */}
      <div className="sticky bottom-0 z-20 -mx-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="glass-strong mx-auto flex w-full max-w-3xl flex-col gap-2.5 rounded-2xl p-3">
          {totalBand}
          {submitButton}
        </div>
      </div>
    </div>
  );
}

function PlanList({ rows, money }) {
  return (
    <ol className="flex flex-col gap-1.5">
      {rows.map((row, idx) => (
        <li key={idx} className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF7F5] px-3 py-2 text-sm">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold tabular-nums text-primary shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
              {idx + 1}
            </span>
            <span className="truncate text-foreground/80">
              {new Date(row.due_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
            </span>
          </span>
          <span className="font-medium tabular-nums text-foreground">{money(row.month_amount)}</span>
        </li>
      ))}
    </ol>
  );
}

export default function SchemeEnrollPage() {
  return (
    <Suspense fallback={<PageLoader />}>
      <EnrollScreen />
    </Suspense>
  );
}