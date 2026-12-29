'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Phone, Mail, MapPin, CreditCard, UserCircle, History,
  Loader2, CheckCircle2, UserPlus, Hash,
} from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSelector } from 'react-redux';
import Link from 'next/link';

import BottomSheet from '@/components/shared/BottomSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import LocationSelect from '@/components/shared/LocationSelect';
import PhoneNumberField from '@/components/shared/PhoneNumberField';
import PillTabs from '@/components/shared/PillTabs';

import { buildUpdateCustomerSchema } from '@/validators/customerSchema';
import { storedValueToPhone, isMaskedValue } from '@/lib/normalizers/customer';
import { useRetrieveCustomer } from '@/hooks/customer/useRetrieveCustomer';
import { useUpdateCustomer } from '@/hooks/customer/useUpdateCustomer';
import { useCountries, useStates, useCities, useIndiaCountryId } from '@/hooks/settings/useLocation';
import { selectIsSuperAdmin } from '@/store/slices/authSlice';
import { formatMobileWithCountryCode } from '@/lib/phoneFormat';
import PhoneLink from '@/components/shared/PhoneLink';
import { initialsOf } from '@/components/features/buyers/buyersUi';

// Redesign 2026-12-29 (Pearl): UI only. Profile = gold header card + detail tiles; Edit = the same form, grouped into
// soft sections with rounded pearl fields.
const FIELD = 'h-11 rounded-xl bg-white';
const PEARL_BTN = 'h-11 w-full gap-2 rounded-xl border-(--pearl-edge) bg-white shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]';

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

function FormSection({ title, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl bg-white/70 p-4 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

const TAB_LABELS = { profile: 'Profile', edit: 'Edit' };
function ProfileTab({ customer, onAttach, isAttached, onClose }) {
  const { customerName, customerMobile, customerPhone, customerEmail, customerAddress, customerPan, taxNo, raw } = customer;
  const partyCode = raw?.party_code && raw.party_code !== 'NA' ? raw.party_code : null;
  const nameParam = customerName ? `name=${encodeURIComponent(customerName)}` : '';
  // Same admin-only gate as the full profile page's own '360' tab — not
  // applicable for a non-admin.
  const isSuperAdmin = useSelector(selectIsSuperAdmin);

  const address = customerAddress && (customerAddress.address || customerAddress.city)
    ? [customerAddress.address, customerAddress.city, customerAddress.state, customerAddress.zip].filter(Boolean).join(', ')
    : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="rates-card flex items-center gap-3 rounded-2xl p-4">
        <span className="brand-coin flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold tracking-wide" aria-hidden="true">
          {initialsOf(customerName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-foreground">{customerName || 'Customer'}</p>
          {customerMobile && <p className="mt-0.5 text-sm text-[#6F4A1B]"><PhoneLink phone={customerMobile} /></p>}
        </div>
        {isAttached && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E2F3E8] px-2.5 py-1 text-[11px] font-semibold text-[#145C37]">
            <CheckCircle2 size={12} aria-hidden="true" /> In session
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {customerPhone && (
          <Detail icon={Phone} label="Phone"><PhoneLink phone={customerPhone} /></Detail>
        )}
        {customerEmail && (
          <Detail icon={Mail} label="Email"><span className="break-all">{customerEmail}</span></Detail>
        )}
        {address && (
          <Detail icon={MapPin} label="Address"><span>{address}</span></Detail>
        )}
        {customerPan && (
          <Detail icon={CreditCard} label="PAN">{customerPan}</Detail>
        )}
        {taxNo && (
          <Detail icon={CreditCard} label="GSTIN">{taxNo}</Detail>
        )}
        {partyCode && (
          <Detail icon={Hash} label="Code">{partyCode}</Detail>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Button
          type="button"
          onClick={onAttach}
          disabled={isAttached}
          className="h-12 w-full gap-2 rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]"
        >
          {isAttached ? <CheckCircle2 size={17} aria-hidden="true" /> : <UserPlus size={17} aria-hidden="true" />}
          {isAttached ? 'Already assigned to session' : 'Assign to Session'}
        </Button>
        {isAttached && (
          <div className={`grid gap-2 ${isSuperAdmin ? 'sm:grid-cols-2' : ''}`}>
            <Button asChild type="button" variant="outline" className={PEARL_BTN}>
              <Link href={`/customers/${customer.customerId}${nameParam ? `?${nameParam}` : ''}`} onClick={onClose}>
                <UserCircle size={16} />
                View Full Profile
              </Link>
            </Button>
            {isSuperAdmin && (
              <Button asChild type="button" variant="outline" className={PEARL_BTN}>
                <Link href={`/customers/${customer.customerId}?tab=360${nameParam ? `&${nameParam}` : ''}`} onClick={onClose}>
                  <History size={16} />
                  Customer 360
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function EditTab({ customer }) {
  const { customer: fullCustomer, isLoading: loadingFull } = useRetrieveCustomer(customer.customerId);
  const updateCustomer = useUpdateCustomer();

  const raw = fullCustomer?.raw ?? customer.raw;
  const schema = useMemo(() => buildUpdateCustomerSchema(raw), [raw]);

  const {
    register, handleSubmit, control, watch, setValue, reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      party_name: customer.customerName ?? '',
      mobile: storedValueToPhone(customer.customerMobile),
      phone: storedValueToPhone(customer.customerPhone),
      email: customer.customerEmail ?? '',
      pan_no: customer.customerPan ?? '',
      tax_no: customer.taxNo ?? '',
      passport_number: customer.passportNumber ?? '',
      aadhaar_number: customer.aadhaarNumber ? String(customer.aadhaarNumber) : '',
      dl_number: customer.dlNumber ?? '',
      address: customer.raw?.address ?? '',
      address_1: customer.raw?.address_1 ?? '',
      country_id: customer.raw?.country_id ?? null,
      state_id: customer.raw?.state_id ?? null,
      city_id: customer.raw?.city_id ?? null,
      nationality_id: customer.nationalityId ?? null,
      pin_code: customer.raw?.pin_code ? String(customer.raw.pin_code) : '',
    },
  });

  useEffect(() => {
    if (!fullCustomer?.raw) return;
    const r = fullCustomer.raw;
    reset({
      party_name: r.party_name ?? '',
      mobile: storedValueToPhone(r.mobile),
      phone: storedValueToPhone(r.phone),
      email: r.email && r.email !== 'NA' ? r.email : '',
      pan_no: r.pan_no && r.pan_no !== 'NA' ? r.pan_no : '',
      tax_no: r.tax_no && r.tax_no !== 'NA' ? r.tax_no : '',
      passport_number: r.passport_number && r.passport_number !== 'NA' ? r.passport_number : '',
      aadhaar_number: r.aadhaar_number ? String(r.aadhaar_number) : '',
      dl_number: r.dl_number && r.dl_number !== 'NA' ? r.dl_number : '',
      address: r.address ?? '',
      address_1: r.address_1 ?? '',
      country_id: r.country_id ?? null,
      nationality_id: r.nationality_id ?? null,
      state_id: r.state_id ?? null,
      city_id: r.city_id ?? null,
      pin_code: r.pin_code ? String(r.pin_code) : '',
    });
  }, [fullCustomer, reset]);

  const countryId = watch('country_id');
  const stateId = watch('state_id');

  // Only cascade-reset when user actually changes the value
  const initialCountryId = raw?.country_id ?? null;
  const initialStateId = raw?.state_id ?? null;
  useEffect(() => {
    if (countryId !== initialCountryId) {
      setValue('state_id', null);
      setValue('city_id', null);
    }
  }, [countryId, initialCountryId, setValue]);
  useEffect(() => {
    if (stateId !== initialStateId) {
      setValue('city_id', null);
    }
  }, [stateId, initialStateId, setValue]);

  const { countries, isLoading: countriesLoading } = useCountries();
  const { states, isLoading: statesLoading } = useStates(countryId);
  const { cities, isLoading: citiesLoading } = useCities(stateId);

  const indiaId = useIndiaCountryId();
  useEffect(() => {
    if (indiaId && countryId == null && initialStateId == null) setValue('country_id', indiaId);
  }, [indiaId, countryId, initialStateId, setValue]);

  const onSubmit = async (formChanges) => {
    if (!raw) return;
    // Don't fall back to the old value on blank — react-hook-form hands back
    // the full current form state here, so a falsy email/address can mean
    // "the user intentionally cleared this," not "nothing changed." Falling
    // back silently undid that clear.
    await updateCustomer.mutateAsync({
      partyId: customer.customerId,
      originalRaw: raw,
      formChanges,
    });
  };

  return (
    <div className="relative">
      {loadingFull && (
        <div className="mb-3 flex w-fit items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          <Loader2 size={11} className="animate-spin" />
          Loading full details…
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
        <FormSection title="Contact">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_party_name">Full name <span className="text-destructive">*</span></Label>
          <Input id="ds_party_name" {...register('party_name')} className={FIELD} />
          {errors.party_name && <p className="text-sm text-destructive">{errors.party_name.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_mobile">Mobile <span className="text-destructive">*</span></Label>
          {isMaskedValue(raw?.mobile) ? (
            <Input id="ds_mobile" value={formatMobileWithCountryCode(raw.mobile)} disabled className={FIELD} />
          ) : (
            <Controller
              name="mobile"
              control={control}
              render={({ field }) => (
                <PhoneNumberField id="ds_mobile" value={field.value} onChange={field.onChange} />
              )}
            />
          )}
          {errors.mobile && <p className="text-sm text-destructive">{errors.mobile.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_phone">Phone <span className="text-muted-foreground text-xs">(optional)</span></Label>
          {isMaskedValue(raw?.phone) ? (
            <Input id="ds_phone" value={formatMobileWithCountryCode(raw.phone)} disabled className={FIELD} />
          ) : (
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <PhoneNumberField id="ds_phone" value={field.value} onChange={field.onChange} />
              )}
            />
          )}
          {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_email">Email</Label>
          <Input
            id="ds_email" type="email" {...register('email')} className={FIELD}
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
        </div>

        </FormSection>

        <FormSection title="Tax & ID documents">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_pan_no">PAN</Label>
          <Input id="ds_pan_no" {...register('pan_no')} disabled={isMaskedValue(raw?.pan_no)} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.pan_no && <p className="text-sm text-destructive">{errors.pan_no.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_tax_no">GSTIN <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ds_tax_no" {...register('tax_no')} disabled={isMaskedValue(raw?.tax_no)} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.tax_no && <p className="text-sm text-destructive">{errors.tax_no.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_passport_number">Passport No <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ds_passport_number" {...register('passport_number')} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.passport_number && <p className="text-sm text-destructive">{errors.passport_number.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_aadhaar_number">Aadhaar No <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ds_aadhaar_number" type="text" inputMode="numeric" maxLength={12} {...register('aadhaar_number')} className={FIELD} />
          {errors.aadhaar_number && <p className="text-sm text-destructive">{errors.aadhaar_number.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ds_dl_number">Driving License <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <Input id="ds_dl_number" {...register('dl_number')} className={FIELD} style={{ textTransform: 'uppercase' }} />
          {errors.dl_number && <p className="text-sm text-destructive">{errors.dl_number.message}</p>}
        </div>

        </FormSection>

        <FormSection title="Address">
        <div className="flex flex-col gap-1.5">
          <Label>Address</Label>
          <Input
            {...register('address')} className={FIELD} placeholder="Address line 1"
          />
          <Input {...register('address_1')} className={FIELD} placeholder="Address line 2 (optional)" />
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
          <Label htmlFor="ds_pin_code">PIN Code</Label>
          <Input
            id="ds_pin_code"
            type="text"
            inputMode="numeric"
            {...register('pin_code')}
            className={FIELD}
            maxLength={6}
          />
          {errors.pin_code && <p className="text-sm text-destructive">{errors.pin_code.message}</p>}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Nationality <span className="text-muted-foreground text-xs">(optional)</span></Label>
          <LocationSelect
            control={control}
            name="nationality_id" items={countries} idKey="country_id" labelKey="country_name"
            placeholder="Select nationality" isLoading={countriesLoading}
          />
        </div>

        </FormSection>

        <Button
          type="submit"
          disabled={updateCustomer.isPending || !isDirty}
          className="mt-1 h-12 rounded-xl text-[15px] font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]"
        >
          {updateCustomer.isPending ? 'Saving…' : 'Save Changes'}
        </Button>
      </form>
    </div>
  );
}

export default function CustomerDetailSheet({ customer, isOpen, onClose, onAttach, isAttached }) {
  const [activeTab, setActiveTab] = useState('profile');
  const [lastOpenKey, setLastOpenKey] = useState(null);
  const openKey = isOpen ? (customer?.customerId ?? 'guest') : null;
  if (openKey !== lastOpenKey) {
    setLastOpenKey(openKey);
    if (isOpen) setActiveTab('profile');
  }
  // No longer admin-only (2026-10-12, confirmed live on OrnaVerse UAT's own
  // native client, logged in as a regular non-admin store operator): Edit
  // Customer — including PAN number and PAN/Other Document upload — opens
  // with no permission error there at all. The previous isSuperAdmin gate
  // here (2026-09-28) didn't match OrnaVerse's own real authorization model;
  // it blocked every operator from a routine, compliance-mandatory billing
  // action (PAN is legally required above a sale threshold) that OrnaVerse
  // itself lets any authorized operator perform.
  const canEdit = isAttached;
  const tabs = canEdit ? ['profile', 'edit'] : ['profile'];
  if (activeTab === 'edit' && !canEdit) {
    setActiveTab('profile');
  }

  if (!customer) return null;

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={customer.customerName || 'Customer'}>
      {tabs.length > 1 && (
        <PillTabs
          tabs={tabs}
          value={activeTab}
          onChange={setActiveTab}
          getKey={(t) => t}
          getLabel={(t) => TAB_LABELS[t]}
          className="-mx-1 px-1"
        />
      )}

      <div className="mt-4">
        {activeTab === 'profile' && (
          <ProfileTab
            customer={customer}
            onAttach={onAttach}
            isAttached={isAttached}
            onClose={onClose}
          />
        )}
        {activeTab === 'edit' && canEdit && (
          <EditTab customer={customer} />
        )}
      </div>

    </BottomSheet>
  );
}