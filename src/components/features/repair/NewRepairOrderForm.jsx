'use client';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { Building2, Store, ShoppingBag, Gem, MapPin, Package, ClipboardList, Camera, CheckCircle2 } from 'lucide-react';
import { useCustomerSession } from '@/hooks/customer/useCustomerSession';
import { useOrderHeaderConfig } from '@/hooks/checkout/useOrderHeaderConfig';
import { useRepairableSoldItems, useRepairStockLocations, useRepairMutation, useTransferRepairOrder } from '@/hooks/repair/useRepairs';
import {
  REPAIR_DOC, REPAIR_TYPE, REPAIR_LOCATION_TYPE,
  priceRepairOrderLines, priceCustomerItemLines, masterItemToRepairProduct,
  buildRepairOrderEntity, createRepairOrder,
} from '@/services/repairService';
import { selectActiveStoreId, selectActiveStoreCode } from '@/store/slices/storeSlice';
import CustomerAttachedBanner from '@/components/shared/CustomerAttachedBanner';
import StepHeader from '@/components/features/checkout/CheckoutStep';
import ListRowsSkeleton from '@/components/shared/ListRowsSkeleton';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, weight } from './repairFormat';
import CustomerItemPicker from './CustomerItemPicker';
import RepairPhotoInput from './RepairPhotoInput';
import {
  PICK_TILE, PICK_ON, PICK_OFF, FIELD, TEXTAREA, PICK_GRID, SUBMIT, PickCheck, ChoiceTile, SoftNote, ActionBar,
} from './repairUi';
import { linkRepairPhoto } from '@/services/repairPhotoService';

function errorMessage(err) {
  return err?.response?.data?.Error?.Message ?? err?.serverMessage ?? err?.message ?? 'Repair order save failed.';
}

const itemKey = (row) => `${row.transaction_id}-${row.transaction_item_id ?? row.item_line_no}-${row.sku ?? ''}`;

function NewRepairOrderFormBody({ onDone }) {
  const companyId = useSelector(selectActiveStoreId);
  const companyCode = useSelector(selectActiveStoreCode);
  const { customerId, customerName } = useCustomerSession();
  const headerConfig = useOrderHeaderConfig(REPAIR_DOC.ORDER);

  const [locationType, setLocationType] = useState(REPAIR_LOCATION_TYPE.HEAD_OFFICE);
  const [chosenLocationId, setStockLocationId] = useState(null);
  const [source, setSource] = useState(REPAIR_TYPE.SOLD_ITEM);
  const [customerItems, setCustomerItems] = useState([]);
  const [selected, setSelected] = useState({});
  const [narration, setNarration] = useState('');
  // Required: one photo of the piece as it came in, stored in the POS database against the repair order.
  const [photo, setPhoto] = useState(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [saved, setSaved] = useState(null);

  const soldItems = useRepairableSoldItems(customerId);
  const stockLocations = useRepairStockLocations(locationType);
  const locations = stockLocations.data?.locations ?? [];
  const transfer = useTransferRepairOrder();

  const stockLocationId = locations.some((l) => l.location_id === chosenLocationId)
    ? chosenLocationId
    : (locations.length === 1 ? locations[0].location_id : null);


  const picked = (soldItems.data ?? []).filter((row) => selected[itemKey(row)]);

  const save = useRepairMutation(async () => {
    if (!headerConfig.isReady) {
      if (headerConfig.isError) headerConfig.refetch();
      throw new Error(headerConfig.isConfigMissing
        ? 'Repair Order is not set up for this store in OrnaVerse.'
        : 'Store configuration is still loading — try again in a moment.');
    }
    const repairLocation = stockLocations.data?.repairLocation;
    if (!repairLocation) throw new Error('Head Office is not configured as the parent of this store in OrnaVerse.');
    if (!stockLocationId) {
      throw new Error(locations.length
        ? 'Select the repair stock location.'
        : `No repair stock location is set up for ${locationType === REPAIR_LOCATION_TYPE.HEAD_OFFICE ? 'Head Office' : 'this store'} in OrnaVerse.`);
    }
    const lines = source === REPAIR_TYPE.CUSTOMER_ITEM
      ? await priceCustomerItemLines({
          companyId,
          products: customerItems.map((c) => masterItemToRepairProduct(c.item, {
            pieces: Number(c.pieces) || 1, netWeight: Number(c.netWeight) || 0,
          })),
        })
      : await priceRepairOrderLines({ selectedProducts: picked, companyId });
    if (!lines.length) throw new Error('OrnaVerse returned no lines for the selected items.');
    const entity = await buildRepairOrderEntity({
      companyId, companyCode, headerConfig,
      customer: { partyId: customerId, name: customerName },
      repairType: source,
      repairLocationType: locationType,
      repairLocation,
      locationId: stockLocationId,
      lines,
      narration: narration.trim(),
    });
    const res = await createRepairOrder(entity);
    if (!res?.EntityId) throw new Error('OrnaVerse did not return the new repair order.');
    let photoLinked = true;
    try {
      await linkRepairPhoto({ fileId: photo.id, transactionId: res.EntityId, documentNo: entity.document_no });
    } catch (err) {
      console.error('[repair] photo link failed', err);
      photoLinked = false;
    }
    return { id: res.EntityId, documentNo: entity.document_no, photoLinked };
  });

  const submit = async () => {
    if (!customerId) return toast.error('Attach the customer first.');
    if (source === REPAIR_TYPE.SOLD_ITEM && !picked.length) return toast.error('Select at least one item.');
    if (source === REPAIR_TYPE.CUSTOMER_ITEM) {
      if (!customerItems.length) return toast.error('Add the customer’s piece.');
      if (customerItems.some((c) => !(Number(c.netWeight) > 0))) {
        return toast.error('Enter the metal weight of each piece.');
      }
    }
    if (photoUploading) return toast.error('Wait for the photo to finish uploading.');
    if (!photo) return toast.error('Add a photo of the piece being repaired.');
    try {
      const result = await save.mutateAsync();
      setSaved(result);
      toast.success(`Repair order ${result.documentNo} saved.`);
      if (!result.photoLinked) toast.error(`The photo could not be attached to ${result.documentNo}. Please tell the tech team.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const sendToHO = async () => {
    try {
      await transfer.mutateAsync(saved.id);
      toast.success(`${saved.documentNo} sent to Head Office.`);
      onDone();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (saved) {
    return (
      <div className="flex flex-col items-center gap-4 py-8 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-[#E2F3E8] text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.25)]">
          <CheckCircle2 size={28} aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">Repair order saved</p>
        <p className="text-2xl font-semibold tracking-tight text-foreground">{saved.documentNo}</p>
        {locationType === REPAIR_LOCATION_TYPE.HEAD_OFFICE ? (
          <>
            <p className="max-w-sm text-sm text-muted-foreground">Send it to Head Office when the piece is handed over to the courier.</p>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
              <Button className={SUBMIT} disabled={transfer.isPending} onClick={sendToHO}>
                {transfer.isPending ? 'Sending…' : 'Send to Head Office now'}
              </Button>
              <Button variant="outline" className="h-12 rounded-xl bg-white" onClick={onDone}>Later</Button>
            </div>
          </>
        ) : (
          <Button className={`${SUBMIT} px-10`} onClick={onDone}>Done</Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <CustomerAttachedBanner customerId={customerId} customerName={customerName} emptyMessage="Attach the customer whose piece is coming in for repair." />

      <div className="flex flex-col gap-2">
        <StepHeader icon={Building2} title="Where will this be repaired?" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[REPAIR_LOCATION_TYPE.HEAD_OFFICE, REPAIR_LOCATION_TYPE.WORKSHOP].map((type) => (
            <ChoiceTile
              key={type}
              on={locationType === type}
              onClick={() => setLocationType(type)}
              icon={type === REPAIR_LOCATION_TYPE.HEAD_OFFICE ? Building2 : Store}
              label={type === REPAIR_LOCATION_TYPE.HEAD_OFFICE ? 'Head Office' : 'Workshop (this store)'}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <StepHeader icon={MapPin} done={!!stockLocationId} title="Repair stock location" />
        {stockLocations.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : locations.length ? (
          <Select value={stockLocationId ? String(stockLocationId) : ''} onValueChange={(v) => setStockLocationId(Number(v))}>
            <SelectTrigger className={FIELD}><SelectValue placeholder="Select location" /></SelectTrigger>
            <SelectContent>
              {locations.map((l) => (
                <SelectItem key={l.location_id} value={String(l.location_id)}>{l.location_name ?? l.name ?? `Location ${l.location_id}`}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <SoftNote tone="rose">No repair stock location is set up for this in OrnaVerse.</SoftNote>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <StepHeader icon={Package} title="What is the customer bringing in?" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[[REPAIR_TYPE.SOLD_ITEM, 'Bought from us', ShoppingBag], [REPAIR_TYPE.CUSTOMER_ITEM, 'Customer’s own piece', Gem]].map(([type, label, Icon]) => (
            <ChoiceTile key={type} on={source === type} onClick={() => setSource(type)} icon={Icon} label={label} />
          ))}
        </div>
      </div>

      {source === REPAIR_TYPE.CUSTOMER_ITEM ? (
        <div className="flex flex-col gap-2">
          <StepHeader icon={Gem} done={customerItems.length > 0} title={`Customer item${customerItems.length ? ` (${customerItems.length})` : ''}`} required />
          <CustomerItemPicker items={customerItems} onChange={setCustomerItems} />
        </div>
      ) : (
      <div className="flex flex-col gap-2">
        <StepHeader
          icon={ShoppingBag}
          done={picked.length > 0}
          title="Sold items"
          required
          meta={picked.length > 0 && (
            <span className="rounded-full bg-[#F6EEEC] px-2 py-0.5 text-[11px] font-semibold text-primary">{picked.length} selected</span>
          )}
        />
        {!customerId ? (
          <SoftNote>Attach a customer to see what they bought.</SoftNote>
        ) : soldItems.isLoading ? (
          <ListRowsSkeleton />
        ) : !(soldItems.data ?? []).length ? (
          <SoftNote>No purchases found for this customer.</SoftNote>
        ) : (
          <div className={PICK_GRID}>
            {soldItems.data.map((row) => {
              const key = itemKey(row);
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
                    <span className="truncate text-xs text-muted-foreground">{row.item_code}{row.sku ? ` · ${row.sku}` : ''}</span>
                    <span className="text-xs text-muted-foreground">
                      {row.document_no} · {formatDate(row.document_date)} · {weight(row.weight)}{row.company_code ? ` · ${row.company_code}` : ''}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      )}

      <div className="flex flex-col gap-2">
        <StepHeader icon={ClipboardList} done={!!narration.trim()} title={<label htmlFor="repair-issue">What needs repairing?</label>} />
        <Textarea id="repair-issue" className={TEXTAREA} value={narration} onChange={(e) => setNarration(e.target.value)} maxLength={250} rows={3} placeholder="e.g. prong loose, stone missing, resize to 14" />
      </div>

      <div className="flex flex-col gap-2">
        <StepHeader icon={Camera} done={!!photo} title="Photo of the piece" required />
        <RepairPhotoInput value={photo} onChange={setPhoto} onUploadingChange={setPhotoUploading} disabled={save.isPending} />
      </div>

      <ActionBar>
        <Button className={`${SUBMIT} md:w-72`} disabled={save.isPending || photoUploading || !photo || !customerId || (source === REPAIR_TYPE.CUSTOMER_ITEM ? !customerItems.length : !picked.length)} onClick={submit}>
          {save.isPending ? 'Saving…' : 'Save Repair Order'}
        </Button>
      </ActionBar>
    </div>
  );
}

export default function NewRepairOrderForm({ onDone }) {
  const { customerId } = useCustomerSession();
  return <NewRepairOrderFormBody key={customerId ?? 'none'} onDone={onDone} />;
}
