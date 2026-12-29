'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Phone, Mail, MapPin, CreditCard,
  ClipboardList, BookOpen,
  ShoppingCart, FileText, RotateCcw, ArrowLeftRight, Coins, Gem, Receipt, Star, Info, Heart, History,
  ExternalLink, Orbit, Globe, Cake, HeartHandshake, Hash, Wallet, UserRound, Sparkles, AlertTriangle,
} from 'lucide-react';
import PearlStat from '@/components/shared/PearlStat';
import { initialsOf } from '@/components/features/buyers/buyersUi';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSelector } from 'react-redux';
import { selectCartCustomerId, selectCartCustomerContactMobile } from '@/store/slices/cartSlice';
import { reportInvalidFields } from '@/lib/forms/reportInvalidFields';
import { useQuery } from '@tanstack/react-query';
import PhoneNumberField from '@/components/shared/PhoneNumberField';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { selectActiveStoreId } from '@/store/slices/storeSlice';
import { getLoyaltyCheckoutSettings } from '@/services/nectorService';
import { isThirdPartyLoyalty } from '@/lib/checkout/loyaltyEligibility';
import { useNectorCheckoutInfo } from '@/hooks/checkout/useNectorCheckoutInfo';
import { QUERY_KEYS } from '@/constants/queryKeys';

import { Button }   from '@/components/ui/button';
import { Input }    from '@/components/ui/input';
import { Label }    from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { GENDER_OPTIONS, MARITAL_STATUS_OPTIONS, RELIGION_OPTIONS } from '@/constants/customerOptions';
import LocationSelect from '@/components/shared/LocationSelect';
import PanDocumentUpload from '@/components/shared/PanDocumentUpload';
import PillTabs from '@/components/shared/PillTabs';
import TicketList from '@/components/features/ticketing/TicketList';
import PurchaseHistory from '@/components/features/buyers/PurchaseHistory';
import EmptyState from '@/components/shared/EmptyState';
import ErrorState from '@/components/shared/ErrorState';
import InlineLoader from '@/components/shared/InlineLoader';

import { buildUpdateCustomerSchema } from '@/validators/customerSchema';
import { storedValueToPhone, isMaskedValue } from '@/lib/normalizers/customer';
import { useCustomerSession }     from '@/hooks/customer/useCustomerSession';
import { useRetrieveCustomer }    from '@/hooks/customer/useRetrieveCustomer';
import { useUpdateCustomer }      from '@/hooks/customer/useUpdateCustomer';
import { useCustomerEnrollments } from '@/hooks/customer/useCustomerEnrollments';
import { useCustomer360 }         from '@/hooks/customer/useCustomer360';
import { useCustomerCredits }     from '@/hooks/transactions/useCustomerCredits';
import { useCustomerWishlist }    from '@/hooks/customer/useCustomerWishlist';
import { useCustomerRecentlyViewed } from '@/hooks/customer/useCustomerRecentlyViewed';
import { useWebsiteActivity }     from '@/hooks/customer/useWebsiteActivity';
import { useAllCatalog }          from '@/hooks/catalog/useAllCatalog';
import { buildSkuIndex, matchBySku } from '@/lib/catalog/matchCatalogBySku';
import { useMasterItemsByCode } from '@/hooks/catalog/useMasterItemsByCode';
import { useLiveCatalogPrices }   from '@/hooks/catalog/useLiveCatalogPrices';
import { useCrossStoreStockCodes } from '@/hooks/catalog/useCrossStoreStockCodes';
import { useCountries, useStates, useCities, useIndiaCountryId } from '@/hooks/settings/useLocation';
import ProductCard from '@/components/features/catalog/ProductCard';
import Logo from '@/components/shared/Logo';
import { formatAmountOrDash } from '@/lib/priceUtils';
import { formatDateNumeric, todayDateString } from '@/lib/dateUtils';
import Link from 'next/link';
import { formatMobileWithCountryCode } from '@/lib/phoneFormat';
import PhoneLink from '@/components/shared/PhoneLink';

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = formatAmountOrDash;
const fmtDate = formatDateNumeric;
const TABS    = ['profile', 'edit', 'schemes', 'points', 'history', '360', 'wishlist', 'RecentlyViewed', 'ticketing'];
const TEXT_TABS = ['profile', 'edit', 'schemes', 'points', '360'];
const TAB_LABELS = {
  profile:  'Profile',
  edit:     'Edit',
  schemes:  'Schemes',
  points:   'Points',
  history:  'Purchase history',
  '360':    '360',
  wishlist: 'Wishlist',
  RecentlyViewed: 'Recently Viewed',
  ticketing: 'Ticketing',
};

const DOC_TYPES = [
  { key: 'order',    label: 'Order',        icon: ShoppingCart },
  { key: 'invoice',  label: 'Invoice',      icon: FileText },
  { key: 'return',   label: 'Return',       icon: RotateCcw },
  { key: 'urd',      label: 'URD Purchase', icon: Coins },
  { key: 'exchange', label: 'Exchange',     icon: ArrowLeftRight },
  { key: 'buyback',  label: 'Buy Back',     icon: Gem },
  { key: 'receipt',  label: 'Receipt',      icon: Receipt },
];

const INSIGHT_ICON = {
  preference:         Star,
  open_order_balance: ShoppingCart,
};

function fmtWeight(grams) {
  if (grams == null) return null;
  return `${Number(grams).toFixed(3)} g`;
}

// ── Shared primitives ─────────────────────────────────────────────────────────
// Redesign 2026-12-29 (Pearl): UI only — detail tiles, pearl rows, soft chips and rounded pearl fields.
const FIELD = 'h-11 rounded-xl bg-white';
const PEARL_BTN = 'rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]';
const ROW = 'flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]';

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl bg-[#FBF8F6] px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <span className="brand-coin flex size-8 shrink-0 items-center justify-center rounded-full" aria-hidden="true"><Icon size={14} /></span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <div className="mt-0.5 wrap-break-word text-sm text-foreground">{children}</div>
      </div>
    </div>
  );
}
function TabLoading({ label }) {
  return <InlineLoader className="py-12" label={label} />;
}
function TabError({ label, onRetry }) {
  return <ErrorState className="py-12" title={label} onRetry={onRetry} />;
}
function TabEmpty({ icon, label }) {
  return <EmptyState className="border-0 py-12" icon={icon} title={label} />;
}

// ── Profile Tab ───────────────────────────────────────────────────────────────
function ProfileTab({ customer }) {
  const { customerId, customerName, customerMobile, customerEmail, customerPan, taxNo, customerAddress, raw } = customer;
  const partyCode  = raw?.party_code && raw.party_code !== 'NA' ? raw.party_code : null;
  const birthDate  = raw?.birth_date  ? fmtDate(raw.birth_date)  : null;
  const anniversary= raw?.anniversary ? fmtDate(raw.anniversary) : null;

  const cartCustomerId = useSelector(selectCartCustomerId);
  const cartContactMobile = useSelector(selectCartCustomerContactMobile);
  const knownMobile = [customerMobile, String(cartCustomerId) === String(customerId) ? cartContactMobile : null]
    .find((m) => m && !isMaskedValue(String(m)));
  const oneviewMobile = knownMobile ? String(knownMobile).replace(/\D/g, '').slice(-10) : null;
  const oneviewBaseUrl = process.env.NEXT_PUBLIC_ONEVIEW_BASE_URL;

  const address = customerAddress && (customerAddress.address || customerAddress.city)
    ? [customerAddress.address, customerAddress.city, customerAddress.state, customerAddress.zip].filter(Boolean).join(', ')
    : null;

  return (
    <div className="flex flex-col gap-4 text-sm">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {customerMobile && <Detail icon={Phone} label="Mobile"><PhoneLink phone={customerMobile} /></Detail>}
        {customerEmail && <Detail icon={Mail} label="Email"><span className="break-all">{customerEmail}</span></Detail>}
        {address && <Detail icon={MapPin} label="Address">{address}</Detail>}
        {customerPan && <Detail icon={CreditCard} label="PAN">{customerPan}</Detail>}
        {taxNo && <Detail icon={CreditCard} label="GSTIN">{taxNo}</Detail>}
        {partyCode && <Detail icon={Hash} label="Customer code">{partyCode}</Detail>}
        {birthDate && <Detail icon={Cake} label="Birthday">{birthDate}</Detail>}
        {anniversary && <Detail icon={HeartHandshake} label="Anniversary">{anniversary}</Detail>}
      </div>
      {customerId != null && oneviewBaseUrl && (
        <Button type="button" variant="outline" className={`h-10 self-start gap-1.5 ${PEARL_BTN}`} onClick={async () => {
          const win = window.open('', '_blank');
          try {
            const res =  await fetch('/api/oneview/token', {
              method: 'POST',
              headers: {'Content-Type':'application/json'},
              body: JSON.stringify({ partyId: customerId, mobile: oneviewMobile }),
            });
            if(!res.ok) throw new Error(`Token request failed: ${res.status}`);
            const { token } = await res.json();
            if(win) win.location = `${oneviewBaseUrl}/${customerId}?token=${token}`
          } catch (err) {
            console.error('[Oneview] failed to open', err);
            win?.close();
          }
        }}>
          <Orbit size={14} aria-hidden="true" />
          Oneview
        </Button>
      )}
      {customerId != null && <CreditBalanceCard customerId={customerId} />}
    </div>
  );
}

function sumCreditBalance(credits) {
  return credits.reduce((sum, c) => sum + (Number(c.balance_amount) || 0), 0);
}

function CreditBalanceCard({ customerId }) {
  const { credits, isLoading, isError, refetch } = useCustomerCredits(customerId);
  const total = sumCreditBalance(credits);

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] p-4 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-[#6F4A1B]">
          <Wallet size={14} aria-hidden="true" /> Credit Balance
        </p>
        {isLoading ? (
          <span className="text-xs text-muted-foreground">Loading…</span>
        ) : isError ? (
          <button type="button" className="text-xs text-status-error underline" onClick={() => refetch()}>
            Failed to load — retry
          </button>
        ) : (
          <p className="text-xl font-semibold tabular-nums text-foreground">{fmt(total)}</p>
        )}
      </div>
      {!isLoading && !isError && credits.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {credits.map((c) => (
            <li key={`${c.document_id}-${c.transaction_id}`} className="flex items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2 text-xs text-muted-foreground">
              <span className="truncate">
                {c.document_name} · {c.document_no}
                {c.document_date ? ` · ${fmtDate(c.document_date)}` : ''}
              </span>
              <span className="shrink-0 font-medium text-foreground">{fmt(Number(c.balance_amount) || 0)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Edit Tab ──────────────────────────────────────────────────────────────────
// OrnaVerse returns birth_date/anniversary as a full ISO datetime
// ("2026-12-05T00:00:00.000") — <input type="date"> needs just the date part.
function toDateInputValue(iso) {
  return iso ? String(iso).slice(0, 10) : '';
}

function EditTab({ customer, onSaved }) {
  const updateCustomer = useUpdateCustomer();
  const raw = customer.raw;
  const schema = useMemo(() => buildUpdateCustomerSchema(raw), [raw]);

  const {
    register, handleSubmit, control, watch, setValue, reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      party_name:  raw?.party_name  ?? '',
      mobile:      storedValueToPhone(raw?.mobile),
      phone:       storedValueToPhone(raw?.phone),
      email:       raw?.email && raw.email !== 'NA' ? raw.email : '',
      pan_no:      raw?.pan_no && raw.pan_no !== 'NA' ? raw.pan_no : '',
      tax_no:      raw?.tax_no && raw.tax_no !== 'NA' ? raw.tax_no : '',
      passport_number: raw?.passport_number && raw.passport_number !== 'NA' ? raw.passport_number : '',
      aadhaar_number:  raw?.aadhaar_number ? String(raw.aadhaar_number) : '',
      dl_number:   raw?.dl_number && raw.dl_number !== 'NA' ? raw.dl_number : '',
      address:     raw?.address     ?? '',
      address_1:   raw?.address_1   ?? '',
      country_id:  raw?.country_id  ?? null,
      state_id:    raw?.state_id    ?? null,
      city_id:     raw?.city_id     ?? null,
      nationality_id: raw?.nationality_id ?? null,
      pin_code:    raw?.pin_code ? String(raw.pin_code) : '',
      birth_date:  toDateInputValue(raw?.birth_date),
      anniversary: toDateInputValue(raw?.anniversary),
      gender:         raw?.gender         || null,
      marital_status: raw?.marital_status || null,
      religion_id:    raw?.religion_id    || null,
      allow_credit:   raw?.allow_credit   ?? false,
      credit_limit:   raw?.credit_limit ? String(raw.credit_limit) : '',
    },
  });

  const allowCredit = watch('allow_credit');

  const loadedPartyIdRef = useRef(null);
  useEffect(() => {
    if (!raw || loadedPartyIdRef.current === raw.party_id) return;
    loadedPartyIdRef.current = raw.party_id;
    reset({
      party_name:  raw?.party_name  ?? '',
      mobile:      storedValueToPhone(raw?.mobile),
      phone:       storedValueToPhone(raw?.phone),
      email:       raw?.email && raw.email !== 'NA' ? raw.email : '',
      pan_no:      raw?.pan_no && raw.pan_no !== 'NA' ? raw.pan_no : '',
      tax_no:      raw?.tax_no && raw.tax_no !== 'NA' ? raw.tax_no : '',
      passport_number: raw?.passport_number && raw.passport_number !== 'NA' ? raw.passport_number : '',
      aadhaar_number:  raw?.aadhaar_number ? String(raw.aadhaar_number) : '',
      dl_number:   raw?.dl_number && raw.dl_number !== 'NA' ? raw.dl_number : '',
      address:     raw?.address     ?? '',
      address_1:   raw?.address_1   ?? '',
      country_id:  raw?.country_id  ?? null,
      state_id:    raw?.state_id    ?? null,
      city_id:     raw?.city_id     ?? null,
      nationality_id: raw?.nationality_id ?? null,
      pin_code:    raw?.pin_code ? String(raw.pin_code) : '',
      birth_date:  toDateInputValue(raw?.birth_date),
      anniversary: toDateInputValue(raw?.anniversary),
      gender:         raw?.gender         || null,
      marital_status: raw?.marital_status || null,
      religion_id:    raw?.religion_id    || null,
      allow_credit:   raw?.allow_credit   ?? false,
      credit_limit:   raw?.credit_limit ? String(raw.credit_limit) : '',
    });
  }, [raw, reset]);

  const countryId = watch('country_id');
  const stateId   = watch('state_id');
  useEffect(() => {
    if (countryId !== raw?.country_id) {
      setValue('state_id', null);
      setValue('city_id', null);
    }
  }, [countryId, raw?.country_id, setValue]);

  useEffect(() => {
    if (stateId !== raw?.state_id) {
      setValue('city_id', null);
    }
  }, [stateId, raw?.state_id, setValue]);

  const { countries, isLoading: countriesLoading } = useCountries();
  const { states,    isLoading: statesLoading }    = useStates(countryId);
  const { cities,    isLoading: citiesLoading }    = useCities(stateId);

  const indiaId = useIndiaCountryId();
  useEffect(() => {
    if (indiaId && countryId == null && raw?.state_id == null) setValue('country_id', indiaId);
  }, [indiaId, countryId, raw?.state_id, setValue]);

  const onSubmit = async (formChanges) => {
    await updateCustomer.mutateAsync({
      partyId:     customer.customerId,
      originalRaw: raw,
      formChanges,
    });
    onSaved?.();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, reportInvalidFields)} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-4 rounded-2xl bg-white/70 p-4 shadow-[inset_0_0_0_1px_var(--pearl-edge)] sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_name">Full name <span className="text-destructive">*</span></Label>
          <Input id="ep_name" {...register('party_name')} className={FIELD} />
          {errors.party_name && <p className="text-sm text-destructive">{errors.party_name.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_mobile">Mobile <span className="text-destructive">*</span></Label>
          {isMaskedValue(raw?.mobile) ? (
            <Input id="ep_mobile" value={formatMobileWithCountryCode(raw.mobile)} disabled className={FIELD} />
          ) : (
            <Controller
              name="mobile"
              control={control}
              render={({ field }) => (
                <PhoneNumberField id="ep_mobile" value={field.value} onChange={field.onChange} />
              )}
            />
          )}
          {errors.mobile && <p className="text-sm text-destructive">{errors.mobile.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_phone">Phone <span className="text-muted-foreground text-xs">(optional)</span></Label>
          {isMaskedValue(raw?.phone) ? (
            <Input id="ep_phone" value={formatMobileWithCountryCode(raw.phone)} disabled className={FIELD} />
          ) : (
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <PhoneNumberField id="ep_phone" value={field.value} onChange={field.onChange} />
              )}
            />
          )}
          {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_email">Email</Label>
          <Input id="ep_email" type="email" {...register('email')} className={FIELD} />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_pan">PAN</Label>
          <Input id="ep_pan" {...register('pan_no')} disabled={isMaskedValue(raw?.pan_no)} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.pan_no && <p className="text-sm text-destructive">{errors.pan_no.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_tax_no">GSTIN <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_tax_no" {...register('tax_no')} disabled={isMaskedValue(raw?.tax_no)} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.tax_no && <p className="text-sm text-destructive">{errors.tax_no.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_passport_number">Passport No <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_passport_number" {...register('passport_number')} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.passport_number && <p className="text-sm text-destructive">{errors.passport_number.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_aadhaar_number">Aadhaar No <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_aadhaar_number" type="text" inputMode="numeric" maxLength={12} {...register('aadhaar_number')} disabled={isMaskedValue(raw?.aadhaar_number ? String(raw.aadhaar_number) : '')} className={FIELD} />
          {errors.aadhaar_number && <p className="text-sm text-destructive">{errors.aadhaar_number.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_dl_number">Driving License <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_dl_number" {...register('dl_number')} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.dl_number && <p className="text-sm text-destructive">{errors.dl_number.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_pin">PIN Code</Label>
          <Input id="ep_pin" type="text" inputMode="numeric" {...register('pin_code')} className={FIELD} maxLength={6} />
          {errors.pin_code && <p className="text-sm text-destructive">{errors.pin_code.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Country</Label>
          <LocationSelect
            control={control}
            name="country_id" items={countries} idKey="country_id" labelKey="country_name"
            placeholder="Select country" isLoading={countriesLoading}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>State</Label>
          <LocationSelect
            control={control}
            name="state_id" items={states} idKey="state_id" labelKey="state_name"
            placeholder="Select state" disabled={!countryId} disabledPlaceholder="Select country first"
            isLoading={statesLoading}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>City</Label>
          <LocationSelect
            control={control}
            name="city_id" items={cities} idKey="city_id" labelKey="city_name"
            placeholder="Select city" disabled={!stateId} disabledPlaceholder="Select state first"
            isLoading={citiesLoading}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Nationality <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <LocationSelect
            control={control}
            name="nationality_id" items={countries} idKey="country_id" labelKey="country_name"
            placeholder="Select nationality" isLoading={countriesLoading}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_birth_date">Birth Date <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_birth_date" type="date" max={todayDateString()} {...register('birth_date')} className={FIELD} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ep_anniversary">Anniversary <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ep_anniversary" type="date" max={todayDateString()} {...register('anniversary')} className={FIELD} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Gender <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Controller
            name="gender"
            control={control}
            render={({ field }) => (
              <Select value={field.value != null ? String(field.value) : ''} onValueChange={(v) => field.onChange(Number(v))}>
                <SelectTrigger className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11"><SelectValue placeholder="Select gender" /></SelectTrigger>
                <SelectContent>
                  {GENDER_OPTIONS.map((g) => <SelectItem key={g.value} value={String(g.value)}>{g.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Marital status <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Controller
            name="marital_status"
            control={control}
            render={({ field }) => (
              <Select value={field.value != null ? String(field.value) : ''} onValueChange={(v) => field.onChange(Number(v))}>
                <SelectTrigger className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11"><SelectValue placeholder="Select marital status" /></SelectTrigger>
                <SelectContent>
                  {MARITAL_STATUS_OPTIONS.map((m) => <SelectItem key={m.value} value={String(m.value)}>{m.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Religion <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Controller
            name="religion_id"
            control={control}
            render={({ field }) => (
              <Select value={field.value != null ? String(field.value) : ''} onValueChange={(v) => field.onChange(Number(v))}>
                <SelectTrigger className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11"><SelectValue placeholder="Select religion" /></SelectTrigger>
                <SelectContent>
                  {RELIGION_OPTIONS.map((r) => <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 rounded-2xl bg-white/70 p-4 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
        <Label>Address</Label>
        <Input {...register('address')} className={FIELD} placeholder="Address line 1" />
        <Input {...register('address_1')} className={FIELD} placeholder="Address line 2 (optional)" />
      </div>

      <div className="flex flex-col gap-1.5 rounded-2xl bg-white/70 p-4 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
        <Label>PAN Document</Label>
        <PanDocumentUpload
          customerId={customer.customerId}
          customerName={customer.customerName}
          originalRaw={raw}
          savedPath={customer.customerPanDocument}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="flex min-h-11 cursor-pointer select-none items-center gap-2.5 rounded-xl bg-[#FBF8F6] px-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          <Controller
            name="allow_credit"
            control={control}
            render={({ field }) => <Checkbox checked={field.value} onCheckedChange={field.onChange} />}
          />
          <span className="text-sm font-medium text-foreground">Allow credit</span>
        </label>
        {allowCredit && (
          <Input id="ep_credit_limit" type="number" inputMode="numeric" placeholder="Credit limit" {...register('credit_limit')} className={FIELD} />
        )}
      </div>

      <Button type="submit" disabled={updateCustomer.isPending || !isDirty} className="mt-1 h-12 rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:w-fit sm:px-8">
        {updateCustomer.isPending ? 'Saving…' : 'Save Changes'}
      </Button>
    </form>
  );
}

// ── Schemes Tab ───────────────────────────────────────────────────────────────
function SchemesTab({ customerId }) {
  const { enrollments, isLoading, isError, refetch } = useCustomerEnrollments({ customerId });

  if (isLoading) return <TabLoading label="Loading schemes…" />;
  if (isError)   return <TabError label="Failed to load schemes." onRetry={refetch} />;
  if (!enrollments.length) return <TabEmpty icon={BookOpen} label="No scheme enrollments." />;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {enrollments.map((e, idx) => (
        <div key={e.enrollmentId ?? idx} className={ROW}>
          <span className="brand-coin flex size-9 shrink-0 items-center justify-center rounded-full" aria-hidden="true"><Gem size={15} /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground truncate">{e.schemeName ?? 'Scheme'}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {fmt(e.schemeAmount)}/month · {e.tenure} months
              {e.enrolledDate ? ` · ${fmtDate(e.enrolledDate)}` : ''}
            </p>
            {e.investedAmount != null && (
              <p className="text-xs text-muted-foreground mt-0.5">Paid: {fmt(e.investedAmount)}</p>
            )}
            {e.nominee && (
              <p className="text-xs text-muted-foreground mt-0.5">
                Nominee: {e.nominee}{e.nomineeAge != null ? ` (${e.nomineeAge} yrs)` : ''}
              </p>
            )}
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
            e.status === 'cancelled'
              ? 'bg-[#FAE6E3] text-[#86352E]'
              : e.status === 'active'
                ? 'bg-[#E2F3E8] text-[#145C37]'
                : (e.status === 'matured' || e.status === 'redeemed')
                  ? 'bg-[#E8EEF8] text-[#2F4A7A]'
                  : 'bg-[#F3EFED] text-[#6B5B58]'
          }`}>
            {e.status}
          </span>
        </div>
      ))}
    </div>
  );
}

function InsightCard({ insight }) {
  const Icon = INSIGHT_ICON[insight.kind] ?? Info;
  const elevated = insight.severity === 'high' || insight.severity === 'critical';

  return (
    <div
      className={`flex items-start gap-3 rounded-xl p-3.5 ${
        elevated ? 'bg-[#FDF3F1] shadow-[inset_0_0_0_1px_#F2D3CE]' : 'bg-[#FCF6EC] shadow-[inset_0_0_0_1px_#EEDCBC]'
      }`}
    >
      <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${elevated ? 'bg-[#FAE6E3] text-[#86352E]' : 'bg-[#F8EBD5] text-[#6F4A1B]'}`} aria-hidden="true">
        {elevated ? <AlertTriangle size={15} /> : <Icon size={15} />}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">{insight.title}</p>
        {insight.detail && <p className="text-xs text-muted-foreground mt-0.5">{insight.detail}</p>}
      </div>
    </div>
  );
}

function DocumentRow({ doc }) {
  const weight = fmtWeight(doc.net_weight ?? doc.weight);

  return (
    <div className={ROW}>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground truncate">{doc.document_no ?? '—'}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {doc.document_date ? fmtDate(doc.document_date) : '—'}
          {doc.pieces != null ? ` · ${doc.pieces} pc` : ''}
          {weight ? ` · ${weight}` : ''}
        </p>
      </div>
      <div className="text-right shrink-0">
        {doc.net_amount != null && <p className="text-sm font-semibold text-foreground">{fmt(doc.net_amount)}</p>}
        {doc.balance_amount > 0 && <p className="mt-0.5 rounded-full bg-[#FAE6E3] px-2 py-0.5 text-[11px] font-semibold text-[#86352E]">Due {fmt(doc.balance_amount)}</p>}
      </div>
    </div>
  );
}

function Customer360Tab({ customerId }) {
  const { insights, documents, totals, isLoading, isError, refetch } = useCustomer360(customerId);
  const { credits, isLoading: creditsLoading } = useCustomerCredits(customerId);
  const creditBalance = sumCreditBalance(credits);
  const [docType, setDocType] = useState('order');

  if (isLoading) return <TabLoading label="Loading customer 360…" />;
  if (isError)   return <TabError label="Failed to load customer 360." onRetry={refetch} />;

  const activeDocs = documents[docType] ?? [];
  const activeLabel = DOC_TYPES.find((d) => d.key === docType)?.label ?? 'record';

  return (
    <div className="flex flex-col gap-4">

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        <PearlStat compact tone="green" icon={Wallet} label="Total Earnings" value={fmt(totals.invoiceTotal)} className="col-span-2 sm:col-span-1" />
        <PearlStat compact icon={Coins} label="Credit Balance" value={creditsLoading ? '…' : fmt(creditBalance)} />
        <PearlStat compact icon={FileText} label="Invoices" value={documents.invoice.length} />
        <PearlStat compact icon={ShoppingCart} label="Orders" value={documents.order.length} />
        <PearlStat compact icon={RotateCcw} label="Returns" value={documents.return.length} />
      </div>

      {insights.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="app-section-title flex items-center gap-1.5"><Sparkles size={15} className="text-primary/70" aria-hidden="true" /> Sales Insights</h3>
          {insights.map((insight, idx) => (
            <InsightCard key={insight.title ?? idx} insight={insight} />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <PillTabs
          tabs={DOC_TYPES}
          value={docType}
          onChange={setDocType}
          scrollable
        />
        {activeDocs.length === 0 ? (
          <TabEmpty icon={ClipboardList} label={`No ${activeLabel.toLowerCase()} records.`} />
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {activeDocs.map((doc, idx) => (
              <DocumentRow key={doc.transaction_id ?? doc.document_id ?? idx} doc={doc} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// A large, safely-above-threshold synthetic cart — never submitted as a real
// document (Preview only ever quotes, it doesn't redeem; redemption happens
// when a real receipt row is later posted, see nectorService.js's own
// header), just enough to clear any tenant's configured min_invoice_value so
// the real available balance comes back instead of an eligibility
// rejection. Confirmed live 2026-10-08 against a real customer: coin_value
// came back identical (1100) for a probe of 50,000 and of 500,000 — Preview
// reflects the stored balance once the gate clears, it doesn't scale with
// cart size.
const LOYALTY_PROBE_AMOUNT = 1000000;

// Same hook, same two endpoints (GetSettings + Preview) checkout's own
// Nector Loyalty tile calls — reported directly (2026-10-08): this card used
// to read a completely different, unrelated upstream (the Shopify storefront
// webhook) and showed 0 for a customer checkout then showed 500 for. Pointing
// both at the one real OrnaVerse-native source closes that gap at the root,
// not just here — whatever checkout would quote is exactly what this shows.
function LucraCoinsCard({ customerMobile, customerId }) {
  const activeStoreId = useSelector(selectActiveStoreId);

  const { data: loyaltySettings } = useQuery({
    queryKey: QUERY_KEYS.NECTOR.LOYALTY_CHECKOUT_SETTINGS(activeStoreId),
    queryFn: () => getLoyaltyCheckoutSettings(activeStoreId),
    enabled: !!activeStoreId,
    staleTime: 5 * 60 * 1000, // near-static, same as checkout's own settings query
  });
  const isThirdParty = isThirdPartyLoyalty(loyaltySettings);
  const probeItemGroup = loyaltySettings?.item_groups?.[0] ?? null;

  const { promotion, isLoading } = useNectorCheckoutInfo(
    {
      mobile: customerMobile,
      companyId: activeStoreId,
      partyId: customerId,
      netAmount: LOYALTY_PROBE_AMOUNT,
      remainingDue: LOYALTY_PROBE_AMOUNT,
      lineItems: probeItemGroup != null
        ? [{ item_group_id: probeItemGroup, taxable_amount: LOYALTY_PROBE_AMOUNT }]
        : [],
    },
    { enabled: !!customerMobile && !!customerId && !!activeStoreId && !!loyaltySettings && isThirdParty }
  );

  const points = promotion?.coin_value ?? 0;
  const notConfigured = !!loyaltySettings && !isThirdParty;
  const settingsLoading = !!activeStoreId && loyaltySettings === undefined;

  return (
    <div className="rates-card flex flex-col gap-3 rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rates-coin flex size-11 shrink-0 items-center justify-center rounded-full" aria-hidden="true"><Coins size={19} /></span>
          <div>
            <p className="text-sm font-semibold text-foreground">Lucira Coins Balance</p>
            <p className="mt-0.5 text-xs text-[#6F4A1B]/80">1 Coin = 1 Rupee</p>
          </div>
        </div>
        <div className="shrink-0">
          <span className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            {!customerMobile || settingsLoading || isLoading ? '—' : points.toLocaleString('en-IN')}
          </span>
        </div>
      </div>
      {!customerMobile && (
        <p className="text-xs text-muted-foreground">No mobile number on file for this customer.</p>
      )}
      {customerMobile && notConfigured && (
        <p className="text-xs text-muted-foreground">Loyalty points aren&apos;t configured for this store.</p>
      )}
    </div>
  );
}

function PointsTab({ customerMobile, customerId }) {
  return (
    <div className="flex flex-col gap-3">
      <LucraCoinsCard customerMobile={customerMobile} customerId={customerId} />
    </div>
  );
}

// Redesign 2026-12-29 (Pearl): a cocoa pill shaped like the card's own stock pill, sitting inside the photo — under
// the stock pill when there is one — instead of a ribbon glued to the card's edge. `className` sets its position.
function WebsiteFlag({ className = '' }) {
  return (
    <span
      className={`pointer-events-none absolute z-10 inline-flex items-center gap-1 rounded-full bg-primary/90 px-2.5 py-1 text-[11px] font-semibold leading-[1.1] text-primary-foreground shadow-[0_4px_12px_-4px_rgba(40,30,28,0.45)] backdrop-blur-sm max-sm:px-2 max-sm:text-[10px] ${className}`}
    >
      <Globe size={11} className="shrink-0" aria-hidden="true" />
      On website
    </span>
  );
}

// A website item with no resolvable OrnaVerse item_id — matches ProductCard's
// own layout/typography exactly (same rounded-2xl card, image aspect, price
// and title treatment) so the grid reads as one consistent system, but isn't
// a button: there's nowhere real for it to navigate to.
function WebsiteItemCard({ title, image, price, comparePrice, meta }) {
  return (
    <div className="product-card flex h-full w-full flex-col overflow-hidden p-2 text-left">
      <div className="product-well relative aspect-square w-full overflow-hidden">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={title ?? ''} className="h-full w-full object-cover mix-blend-multiply" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1.5">
            <Logo variant="icon" color="brown" width={32} height={32} className="opacity-40" />
            <span className="text-[10px] text-muted-foreground/60 tracking-wide">No image</span>
          </div>
        )}
        <WebsiteFlag className="left-2 top-2" />
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-1.5 pt-3 pb-1.5 sm:px-2">
        <span className="min-h-4 text-xs sm:block hidden text-muted-foreground">{meta ?? ' '}</span>
        {price != null ? (
          <p className="flex flex-wrap items-baseline gap-x-1.5 font-sans text-sm font-bold text-foreground sm:text-base md:text-lg">
            {fmt(price)}
            {comparePrice != null && comparePrice > price && (
              <span className="text-[11px] font-medium text-muted-foreground line-through sm:text-xs">{fmt(comparePrice)}</span>
            )}
          </p>
        ) : (
          <p className="font-sans text-xs font-medium text-muted-foreground sm:text-sm">Price unavailable</p>
        )}
        <p className="line-clamp-3 min-h-10 text-xs sm:text-sm font-semibold leading-snug text-foreground">
          {title ?? 'Untitled product'}
        </p>
      </div>
    </div>
  );
}

function websiteWishlistToCard(item, idx) {
  return {
    key: `web-wishlist-${item.variantId ?? item.productId ?? idx}`,
    title: item.title,
    image: item.image,
    price: item.price ?? null,
    comparePrice: item.comparePrice ?? null,
    meta: [item.color, item.size].filter(Boolean).join(' · ') || null,
  };
}

function websiteCartToCard(item, idx) {
  return {
    key: `web-cart-${item.sku ?? item.variantId ?? idx}`,
    title: item.title,
    image: item.image,
    price: item.finalPrice ?? item.price ?? null,
    comparePrice: item.comparePrice ?? null,
    meta: [item.color, item.size].filter(Boolean).join(' · ') || null,
  };
}

// Only ~18% of website wishlist items and ~96% of website cart items carry a
// sku — the rest only have Shopify product/variant IDs, which don't resolve
// to a real OrnaVerse item_id without a much bigger per-style crawl. So a
// website item is only ever clickable/add-to-cart-able when its sku matches
// a real catalog row; everything else stays a plain read-only reference card.
function partitionWebsiteItems(webItems, resolve) {
  const matched = [];
  const unmatched = [];
  for (const item of webItems) {
    const row = resolve(item);
    if (row) matched.push(row);
    else unmatched.push(item);
  }
  return { matched, unmatched };
}

function WebsiteProductCard({ catalogRow, price, isPricing, realStock }) {
  const showStockBadge = realStock != null;
  return (
    <div className="relative">
      {/* The card's photo sits 0.5rem in, its pills another 0.5rem; under the stock pill when that shows. */}
      <WebsiteFlag className={`left-4 ${showStockBadge ? 'top-11 max-sm:top-10' : 'top-4'}`} />
      <ProductCard
        product={{ ...catalogRow, price, is_pricing: isPricing }}
        showStockBadge={showStockBadge}
        realStock={realStock}
      />
    </div>
  );
}

// ── Wishlist Tab ──────────────────────────────────────────────────────────────
function WishlistTab({ customerId, customerMobile, customerEmail }) {
  const activeStoreId = useSelector(selectActiveStoreId);
  const { items, isLoading, isError } = useCustomerWishlist(customerId, customerMobile);
  const { wishlist: webWishlist, cart: webCart, abandonedCart: webAbandonedCart } = useWebsiteActivity(customerId, customerMobile, customerEmail);
  const { data: catalog = [] } = useAllCatalog(activeStoreId);
  const skuIndex = useMemo(() => buildSkuIndex(catalog), [catalog]);

  const { matched: matchedWishlist, unmatched: unmatchedWishlist } = useMemo(
    () => partitionWebsiteItems(webWishlist, (item) => matchBySku(item.sku, skuIndex)), [webWishlist, skuIndex],
  );
  const { matched: matchedCart, unmatched: unmatchedCart } = useMemo(
    () => partitionWebsiteItems(webCart, (item) => matchBySku(item.sku, skuIndex)), [webCart, skuIndex],
  );
  const { matched: matchedAbandoned, unmatched: unmatchedAbandoned } = useMemo(
    () => partitionWebsiteItems(webAbandonedCart, (item) => matchBySku(item.sku, skuIndex)), [webAbandonedCart, skuIndex],
  );

  // Second tier — a sku that's real but just isn't assigned/stocked at THIS
  // store never shows up in the fast in-stock catalog cache above, even
  // though the item genuinely exists in OrnaVerse. A small, targeted master-
  // item lookup (not a full-catalog crawl) catches those.
  const unmatchedSkus = useMemo(
    () => [...unmatchedWishlist, ...unmatchedCart, ...unmatchedAbandoned].map((item) => item.sku).filter((sku) => sku?.trim()),
    [unmatchedWishlist, unmatchedCart, unmatchedAbandoned],
  );
  const masterItemBySku = useMasterItemsByCode(unmatchedSkus);
  const resolveViaMaster = (item) => masterItemBySku.get(item.sku) ?? null;
  const { matched: matchedWishlistMaster, unmatched: unmatchedWishlistFinal } = useMemo(
    () => partitionWebsiteItems(unmatchedWishlist, resolveViaMaster), [unmatchedWishlist, masterItemBySku],
  );
  const { matched: matchedCartMaster, unmatched: unmatchedCartFinal } = useMemo(
    () => partitionWebsiteItems(unmatchedCart, resolveViaMaster), [unmatchedCart, masterItemBySku],
  );
  const { matched: matchedAbandonedMaster, unmatched: unmatchedAbandonedFinal } = useMemo(
    () => partitionWebsiteItems(unmatchedAbandoned, resolveViaMaster), [unmatchedAbandoned, masterItemBySku],
  );

  // A duplicate website entry (same product wishlisted twice, also sitting in
  // the cart, or also abandoned) resolves to the same catalog row more than
  // once — render it as a single card, not a repeat.
  const matchedWeb = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const row of [
      ...matchedWishlist, ...matchedCart, ...matchedAbandoned,
      ...matchedWishlistMaster, ...matchedCartMaster, ...matchedAbandonedMaster,
    ]) {
      const key = `${row.item_id}-${row.item_size_id ?? 'base'}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(row);
    }
    return out;
  }, [matchedWishlist, matchedCart, matchedAbandoned, matchedWishlistMaster, matchedCartMaster, matchedAbandonedMaster]);

  const allPricedItems = useMemo(() => [...items, ...matchedWeb], [items, matchedWeb]);
  const { priceById, settledIds } = useLiveCatalogPrices(allPricedItems);
  const itemIds = useMemo(() => allPricedItems.map((i) => i.item_id), [allPricedItems]);
  const { stockByItemId, isLoading: stockLoading } = useCrossStoreStockCodes(itemIds);

  if (isLoading) return <TabLoading label="Loading wishlist…" />;
  if (isError)   return <TabError label="Failed to load wishlist." />;
  if (items.length === 0 && webWishlist.length === 0 && webCart.length === 0 && webAbandonedCart.length === 0) {
    return <TabEmpty icon={Heart} label="No wishlisted products yet." />;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => {
        const price = priceById.get(item.item_id) ?? null;
        const isPricing = price == null && !settledIds.has(item.item_id);
        return (
          <ProductCard
            key={`${item.item_id}-${item.item_size_id ?? 'base'}`}
            product={{ ...item, price, is_pricing: isPricing }}
            showStockBadge={!stockLoading}
            realStock={stockByItemId.get(item.item_id) ?? null}
          />
        );
      })}
      {matchedWeb.map((row) => {
        const price = priceById.get(row.item_id) ?? null;
        const isPricing = price == null && !settledIds.has(row.item_id);
        return (
          <WebsiteProductCard
            key={`web-matched-${row.item_id}-${row.item_size_id ?? 'base'}`}
            catalogRow={row}
            price={price}
            isPricing={isPricing}
            realStock={stockLoading ? null : stockByItemId.get(row.item_id) ?? null}
          />
        );
      })}
      {unmatchedWishlistFinal.map((item, idx) => {
        const { key, ...card } = websiteWishlistToCard(item, idx);
        return <WebsiteItemCard key={key} {...card} />;
      })}
      {unmatchedCartFinal.map((item, idx) => {
        const { key, ...card } = websiteCartToCard(item, idx);
        return <WebsiteItemCard key={key} {...card} meta={`In cart on website${card.meta ? ` · ${card.meta}` : ''}`} />;
      })}
      {unmatchedAbandonedFinal.map((item, idx) => {
        const { key, ...card } = websiteCartToCard(item, idx);
        return <WebsiteItemCard key={`abandoned-${key}`} {...card} meta={`Abandoned cart on website${card.meta ? ` · ${card.meta}` : ''}`} />;
      })}
    </div>
  );
}

// ── Recently Viewed Tab ───────────────────────────────────────────────────────
function RecentlyViewedTab({ customerId, customerMobile, customerEmail }) {
  const { items, isLoading, isError } = useCustomerRecentlyViewed(customerId, customerMobile);
  const { priceById, settledIds } = useLiveCatalogPrices(items);
  const itemIds = useMemo(() => items.map((i) => i.item_id), [items]);
  const { stockByItemId, isLoading: stockLoading } = useCrossStoreStockCodes(itemIds);
  const { recentlyViewed: webViewed } = useWebsiteActivity(customerId, customerMobile, customerEmail);

  if (isLoading) return <TabLoading label="Loading recently viewed…" />;
  if (isError)   return <TabError label="Failed to load recently viewed products." />;
  if (items.length === 0 && webViewed.length === 0) {
    return <TabEmpty icon={History} label="No recently viewed products yet." />;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => {
        const price = priceById.get(item.item_id) ?? null;
        const isPricing = price == null && !settledIds.has(item.item_id);
        return (
          <ProductCard
            key={`${item.item_id}-${item.item_size_id ?? 'base'}`}
            product={{ ...item, price, is_pricing: isPricing }}
            showStockBadge={!stockLoading}
            realStock={stockByItemId.get(item.item_id) ?? null}
          />
        );
      })}
      {webViewed.map((view, idx) => (
        <WebsiteItemCard
          key={`web-viewed-${view.variantId ?? idx}`}
          title={view.title}
          image={null}
          price={null}
          meta={view.timestamp ? `Viewed on website · ${fmtDate(view.timestamp)}` : 'Viewed on website'}
        />
      ))}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function CustomerDetailPage() {
  const params       = useParams();
  const router       = useRouter();
  const searchParams = useSearchParams();
  const partyId      = Number(params?.customerId);
  const fallbackCustomerName = searchParams.get('name');
  const isSuperAdmin = useSelector(selectIsSuperAdmin);
  // 'edit' no longer admin-only (2026-10-12) — same reasoning, and the same
  // live confirmation on OrnaVerse's own non-admin operator session, as the
  // CustomerDetailSheet/proxy gates already removed: editing a customer
  // (including PAN, a compliance-mandatory field above a sale threshold)
  // works there with no permission error. This page's own 'edit' tab had an
  // independent gate those earlier fixes never touched, blocking the exact
  // same routine action through this entry point only. '360' stays
  // admin-only — a separate analytics view, no evidence OrnaVerse treats it
  // the same way.
  const { customerId: attachedCustomerId } = useCustomerSession();
  const isLoggedInCustomer = !!partyId && Number(attachedCustomerId) === partyId;
  const visibleTabs = TABS.filter((t) => (t === '360' ? isSuperAdmin : t !== 'history' || isSuperAdmin || isLoggedInCustomer));
  const [activeTab, setActiveTab] = useState(() => {
    const requested = searchParams.get('tab');
    if (requested && visibleTabs.includes(requested)) return requested;
    return isSuperAdmin ? 'edit' : 'profile';
  });

  const { customer, isLoading, isError, refetch } = useRetrieveCustomer(partyId, {
    enabled: !!partyId,
  });

  const wasAttachedRef = useRef(false);
  useEffect(() => {
    if (attachedCustomerId === partyId) {
      wasAttachedRef.current = true;
    } else if (wasAttachedRef.current) {
      router.replace('/dashboard');
    }
  }, [attachedCustomerId, partyId, router]);

  const handleSaved = () => {
    refetch();
  };

  return (
    <div className="flex w-full flex-col gap-4 p-4 pb-8 md:p-6">
      {isLoading && (
        <InlineLoader
          className="py-16"
          label={fallbackCustomerName ? `Loading ${fallbackCustomerName}'s profile…` : 'Loading customer…'}
        />
      )}

      {isError && !isLoading && (
        <div className="app-card flex flex-col items-center gap-3 rounded-2xl py-16 text-center">
          <p className="text-sm text-[#86352E]">
            {fallbackCustomerName ? `Failed to load ${fallbackCustomerName}'s profile.` : 'Failed to load customer.'}
          </p>
          <Button type="button" variant="outline" className={`h-11 ${PEARL_BTN}`} onClick={refetch}>Retry</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => router.push('/dashboard')}>
            Back to Dashboard
          </Button>
        </div>
      )}

      {customer && !isLoading && (
        <div className="flex flex-col gap-4">
          {/* Redesign 2026-12-29 (Pearl): gold customer header, the POS's segmented tabs in a pinned glass bar, then
              the active tab in a pearl card. */}
          <div className="rates-card flex items-center gap-3 rounded-2xl p-4 sm:gap-4 sm:p-5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => router.push('/dashboard')}
              aria-label="Back to dashboard"
              className={`size-10 shrink-0 rounded-full ${PEARL_BTN}`}
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </Button>
            <span className="brand-coin flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold tracking-wide sm:size-14 sm:text-base" aria-hidden="true">
              {initialsOf(customer.customerName ?? fallbackCustomerName)}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">{customer.customerName ?? fallbackCustomerName}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#6F4A1B]">
                {customer.raw?.party_code && customer.raw.party_code !== 'NA' && (
                  <span className="rounded-full bg-white/70 px-2 py-0.5 font-medium">Code: {customer.raw.party_code}</span>
                )}
                {customer.customerMobile && (
                  <span className="flex items-center gap-1"><Phone size={12} aria-hidden="true" /><PhoneLink phone={customer.customerMobile} /></span>
                )}
                {isLoggedInCustomer && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#E2F3E8] px-2 py-0.5 font-semibold text-[#145C37]">
                    <UserRound size={11} aria-hidden="true" /> In session
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="glass-strong sticky top-2 z-10 rounded-2xl p-1.5">
            <PillTabs
              tabs={visibleTabs}
              value={activeTab}
              onChange={setActiveTab}
              getKey={(t) => t}
              getLabel={(t) => TAB_LABELS[t]}
              scrollable
            />
          </div>
          <div className="app-card rounded-2xl p-4 sm:p-5">
          <div className={TEXT_TABS.includes(activeTab) ? 'max-w-full w-full' : 'w-full'}>
            {activeTab === 'profile' && <ProfileTab customer={customer} />}
            {activeTab === 'edit'    && <EditTab customer={customer} onSaved={handleSaved} />}
            {activeTab === 'schemes' && <SchemesTab customerId={customer.customerId} />}
            {activeTab === 'points'  && <PointsTab customerMobile={customer.customerMobile} customerId={customer.customerId} />}
            {activeTab === 'history' && visibleTabs.includes('history') && <PurchaseHistory customerId={customer.customerId} />}
            {activeTab === '360'     && isSuperAdmin && <Customer360Tab customerId={customer.customerId} />}
            {activeTab === 'wishlist' && <WishlistTab customerId={customer.customerId} customerMobile={customer.customerMobile} customerEmail={customer.customerEmail} />}
            {activeTab === 'RecentlyViewed' && <RecentlyViewedTab customerId={customer.customerId} customerMobile={customer.customerMobile} customerEmail={customer.customerEmail} />}
            {activeTab === 'ticketing' && <TicketList partyId={customer.customerId} />}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
