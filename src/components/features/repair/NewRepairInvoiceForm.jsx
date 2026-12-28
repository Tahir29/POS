'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Wrench, IndianRupee, UserCheck, CreditCard, StickyNote } from 'lucide-react';
import { useCustomerSession } from '@/hooks/customer/useCustomerSession';
import { useOrderHeaderConfig } from '@/hooks/checkout/useOrderHeaderConfig';
import { useRepairedItemsReadyForBilling, useRepairMutation } from '@/hooks/repair/useRepairs';
import {
  REPAIR_DOC, priceRepairInvoiceLines, applyRepairCharge, aggregateLineTotals,
  buildRepairInvoiceEntity, createRepairInvoice,
} from '@/services/repairService';
import { buildReceiptDetails } from '@/lib/checkout/documentFields';
import { validatePayments } from '@/lib/checkout/paymentModeRules';
import { selectActiveStoreId, selectActiveStoreCode } from '@/store/slices/storeSlice';
import CustomerAttachedBanner from '@/components/shared/CustomerAttachedBanner';
import ListRowsSkeleton from '@/components/shared/ListRowsSkeleton';
import SalesPersonSelect from '@/components/features/checkout/SalesPersonSelect';
import CheckoutPaymentSection from '@/components/features/checkout/CheckoutPaymentSection';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatINR, formatDate, weight } from './repairFormat';
import StepHeader from '@/components/features/checkout/CheckoutStep';
import {
  PICK_TILE, PICK_ON, PICK_OFF, TEXTAREA, PICK_GRID, SUBMIT, PickCheck, SoftNote, TotalBand, ActionBar,
} from './repairUi';

function errorMessage(err) {
  return err?.response?.data?.Error?.Message ?? err?.serverMessage ?? err?.message ?? 'Repair invoice save failed.';
}

const rowKey = (row) => `${row.transaction_id}-${row.transaction_item_id ?? row.item_line_no}`;

function NewRepairInvoiceFormBody({ onDone }) {
  const companyId = useSelector(selectActiveStoreId);
  const companyCode = useSelector(selectActiveStoreCode);
  const { customerId, customerName, customerMobile } = useCustomerSession();
  const headerConfig = useOrderHeaderConfig(REPAIR_DOC.INVOICE);
  const readyItems = useRepairedItemsReadyForBilling(customerId);

  const [selected, setSelected] = useState({});
  const [lines, setLines] = useState([]);
  const [charges, setCharges] = useState({});
  const [pricing, setPricing] = useState(false);
  const [salesPersonId, setSalesPersonId] = useState(null);
  const [payments, setPayments] = useState([]);
  const [narration, setNarration] = useState('');
  const [saved, setSaved] = useState(null);

  const picked = (readyItems.data ?? []).filter((row) => selected[rowKey(row)]);
  const chargedLines = lines.map((line, i) => applyRepairCharge(line, charges[i]));
  const totals = aggregateLineTotals(chargedLines);

  const priceSelection = async () => {
    if (!picked.length) return toast.error('Select the repaired items the customer is collecting.');
    setPricing(true);
    try {
      const priced = await priceRepairInvoiceLines({
        selectedProducts: picked, partyId: customerId,
      });
      if (!priced.length) throw new Error('OrnaVerse returned no lines for these items.');
      setLines(priced);
      setCharges({});
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPricing(false);
    }
  };

  const save = useRepairMutation(async () => {
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      throw new Error(headerConfig.isConfigMissing
        ? 'Repair Invoice is not set up for this store in OrnaVerse.'
        : 'Store configuration is still loading — try again in a moment.');
    }
    const receiptDetails = totals.net_amount > 0.01
      ? buildReceiptDetails({
          paymentModes: payments,
          customerId, activeStoreId: companyId, exchangeRate: 1, headerConfig,
        })
      : [];
    const entity = await buildRepairInvoiceEntity({
      companyId, companyCode, headerConfig,
      customer: { partyId: customerId, name: customerName, mobile: customerMobile },
      salesPersonId, lines: chargedLines, receiptDetails, narration: narration.trim(),
    });
    const res = await createRepairInvoice(entity);
    if (!res?.EntityId) throw new Error('OrnaVerse did not return the new repair invoice.');
    return { id: res.EntityId, documentNo: entity.document_no, posted: entity.auto_posting };
  });

  const submit = async () => {
    if (!customerId) return toast.error('Attach the customer first.');
    if (!lines.length) return toast.error('Add the repaired items first.');
    if (!salesPersonId) return toast.error('Select the jewelry consultant.');
    if (totals.net_amount > 0.01) {
      const paymentError = validatePayments(payments, { amountDue: totals.net_amount, label: 'the total charge' });
      if (paymentError) return toast.error(paymentError);
    }
    try {
      const result = await save.mutateAsync();
      setSaved(result);
      toast.success(`Repair invoice ${result.documentNo} saved.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (saved) {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <p className="text-sm text-muted-foreground">Repair invoice saved</p>
        <p className="font-heading text-2xl text-foreground">{saved.documentNo}</p>
        {!saved.posted && (
          <p className="max-w-sm text-sm text-muted-foreground">This store&apos;s repair invoices are saved as drafts in OrnaVerse and posted there.</p>
        )}
        <Button className="h-12" onClick={onDone}>Done</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} emptyMessage="Attach the customer who is collecting the repaired piece." />

      {!lines.length ? (
        <div className="flex flex-col gap-2">
          <StepHeader
            icon={Wrench}
            done={picked.length > 0}
            title="Repaired items ready to bill"
            required
            meta={picked.length > 0 && (
              <span className="rounded-full bg-[#F6EEEC] px-2 py-0.5 text-[11px] font-semibold text-primary">{picked.length} selected</span>
            )}
          />
          {!customerId ? (
            <SoftNote>Attach a customer to see their repaired pieces.</SoftNote>
          ) : readyItems.isLoading ? (
            <ListRowsSkeleton />
          ) : !(readyItems.data ?? []).length ? (
            <SoftNote>Nothing is back in this store for this customer yet. The piece shows here once this store authorises its Receipt From HO.</SoftNote>
          ) : (
            <>
              <div className={PICK_GRID}>
                {readyItems.data.map((row) => {
                  const key = rowKey(row);
                  const on = !!selected[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSelected((s) => ({ ...s, [key]: !on }))}
                      className={`${PICK_TILE} ${on ? PICK_ON : PICK_OFF}`}
                    >
                      <PickCheck on={on} />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-foreground">{row.item_name ?? row.item_code}</span>
                        <span className="truncate text-xs text-muted-foreground">{row.item_code}{row.new_bag_no ? ` · ${row.new_bag_no}` : ''}</span>
                        <span className="text-xs text-muted-foreground">Repair {row.document_no} · {formatDate(row.document_date)} · {weight(row.weight)}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <Button className="h-11 rounded-xl bg-white font-semibold sm:w-fit sm:px-8" variant="outline" disabled={pricing || !picked.length} onClick={priceSelection}>
                {pricing ? 'Loading from OrnaVerse…' : `Add ${picked.length || ''} item${picked.length === 1 ? '' : 's'}`}
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <StepHeader
            icon={IndianRupee}
            title="Repair charges"
            action={(
              <button type="button" className="h-9 rounded-full bg-white px-3.5 text-xs font-semibold text-primary shadow-[0_0_0_1px_var(--pearl-edge)] hover:bg-[#FBF8F6]" onClick={() => setLines([])}>
                Change items
              </button>
            )}
          />
          <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
          {chargedLines.map((line, i) => (
            <div key={`${line.item_code}-${line.item_line_no}-${i}`} className="app-tile flex flex-col gap-3 rounded-2xl p-3.5">
              <div>
                <p className="text-sm font-medium text-foreground">{line.item_name ?? line.item_code}</p>
                <p className="text-xs text-muted-foreground">{line.item_code} · net {weight(line.net_weight)}</p>
              </div>
              <div className="flex items-center gap-3">
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={charges[i] ?? ''}
                  onChange={(e) => setCharges((c) => ({ ...c, [i]: e.target.value }))}
                  placeholder="Repair charge (₹)"
                  aria-label={`Repair charge for ${line.item_code}`}
                  className="h-11 rounded-xl bg-white tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="shrink-0 rounded-full bg-[#F4EFEC] px-2 py-1 text-[11px] font-medium text-muted-foreground">+ tax {formatINR(line.tax_amount)}</span>
              </div>
            </div>
          ))}
          </div>

          <div className="flex flex-col gap-1.5 rounded-2xl bg-[#FAF7F5] px-4 py-3 text-sm shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
            <div className="flex justify-between"><span className="text-muted-foreground">Charges</span><span className="tabular-nums">{formatINR(totals.sub_total)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span className="tabular-nums">{formatINR(totals.tax_amount)}</span></div>
          </div>

          <div className="flex flex-col gap-2">
            <StepHeader icon={UserCheck} done={!!salesPersonId} title="Jewelry consultant" />
            <SalesPersonSelect companyId={companyId} value={salesPersonId} onChange={setSalesPersonId} />
          </div>

          {totals.net_amount > 0.01 && (
            <div className="flex flex-col gap-2">
              <StepHeader icon={CreditCard} title={`Payment (${formatINR(totals.net_amount)})`} />
              <CheckoutPaymentSection
                bare
                hideHelpers
                allowPartial={false}
                amountDue={totals.net_amount}
                onChange={setPayments}
                partyId={customerId}
                partyMobile={customerMobile}
                storeId={companyId}
              />
            </div>
          )}

          <div className="flex flex-col gap-2">
            <StepHeader icon={StickyNote} title={<label htmlFor="rin-note">Note</label>} />
            <Textarea id="rin-note" className={TEXTAREA} value={narration} onChange={(e) => setNarration(e.target.value)} maxLength={250} rows={2} />
          </div>

          <ActionBar>
            <div className="md:flex-1"><TotalBand label="Total" amount={formatINR(totals.net_amount)} /></div>
            <Button className={`${SUBMIT} md:w-80`} disabled={save.isPending} onClick={submit}>
              {save.isPending ? 'Saving…' : `Create Repair Invoice${totals.net_amount ? ` · ${formatINR(totals.net_amount)}` : ''}`}
            </Button>
          </ActionBar>
        </div>
      )}
    </div>
  );
}

export default function NewRepairInvoiceForm({ onDone }) {
  const { customerId } = useCustomerSession();
  return <NewRepairInvoiceFormBody key={customerId ?? 'none'} onDone={onDone} />;
}
