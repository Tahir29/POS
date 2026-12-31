'use client';

import { SlidersHorizontal, X } from 'lucide-react';

import BottomSheet from '@/components/shared/BottomSheet';
import { FiltersSheetFooter, FILTERS_SHEET_FOOTER_CLS } from '@/components/shared/DocumentListFilters';
import TicketDateRange from '@/components/features/ticketing/TicketDateRange';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { formatDatePadded } from '@/lib/dateUtils';

const ANY = '__any__';
export const EMPTY_TICKET_FILTERS = { store: '', category: '', status: '' };

/** Same pearl button as the Filters button on Orders / Invoices, with the number of filters in use. */
export function TicketFiltersButton({ count, onClick }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      className="h-11 shrink-0 gap-2 rounded-xl border-(--pearl-edge) bg-white px-4 text-sm font-medium text-foreground shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]"
    >
      <SlidersHorizontal size={16} aria-hidden="true" />
      Filters
      {count > 0 && (
        <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">
          {count}
        </span>
      )}
    </Button>
  );
}

/** The filters in use as removable chips, so it is always clear why the list is shorter. */
export function TicketFilterChips({ chips, onClearAll }) {
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.onRemove}
          aria-label={`Remove filter ${c.label}`}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white pl-3 pr-2 text-xs font-medium text-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge-warm)] transition-colors hover:bg-[#FBF1DC]"
        >
          {c.label}
          <X size={12} className="text-muted-foreground" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={onClearAll} className="h-8 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-foreground">
        Clear all
      </button>
    </div>
  );
}

function Section({ title, hint, children }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {hint && <span className="text-[11px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function OptionSelect({ label, value, options, onChange, allLabel }) {
  return (
    <Select value={value || ANY} onValueChange={(v) => onChange(v === ANY ? '' : v)}>
      <SelectTrigger className="h-11 w-full rounded-xl bg-white" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{allLabel}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}{o.count != null ? ` · ${o.count}` : ''}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Two or three big chips: who the ticket is waiting on. */
function PendingWithChips({ value, options, onChange }) {
  return (
    <div role="radiogroup" aria-label="Pending with" className="grid grid-cols-3 gap-2">
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'flex min-h-11 flex-col items-center justify-center rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors',
              on ? 'bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(90,65,63,0.8)]'
                : 'bg-white text-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)] hover:bg-(--pearl-hover)',
            )}
          >
            {o.label}
            {o.count != null && <span className={cn('text-[11px] font-medium tabular-nums', on ? 'text-white/80' : 'text-muted-foreground')}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Filters sheet for the ticket list. Every option comes from the tickets loaded, with its count,
 * so nothing offered leads to an empty list. Changes apply straight away; Apply just closes.
 */
export default function TicketFiltersSheet({
  isOpen, onClose, onClearAll,
  range, onRangeChange,
  pendingWith, pendingOptions, onPendingWithChange,
  filters, onFiltersChange, storeOptions, categoryOptions, statusOptions,
}) {
  const set = (key) => (v) => onFiltersChange({ ...filters, [key]: v });
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Filter tickets"
      footerClassName={FILTERS_SHEET_FOOTER_CLS}
      footer={<FiltersSheetFooter onClearAll={onClearAll} onApply={onClose} />}
    >
      <div className="flex flex-col gap-5">
        {onRangeChange && (
          <Section title="Date raised">
            <TicketDateRange value={range} onChange={onRangeChange} stacked />
          </Section>
        )}
        <Section title="Pending with" hint="Who has to act next">
          <PendingWithChips value={pendingWith} options={pendingOptions} onChange={onPendingWithChange} />
        </Section>
        {storeOptions.length > 1 && (
          <Section title="Store">
            <OptionSelect label="Store" value={filters.store} options={storeOptions} onChange={set('store')} allLabel="All stores" />
          </Section>
        )}
        {categoryOptions.length > 0 && (
          <Section title="Category" hint="Any product on the ticket">
            <OptionSelect label="Category" value={filters.category} options={categoryOptions} onChange={set('category')} allLabel="All categories" />
          </Section>
        )}
        {statusOptions.length > 0 && (
          <Section title="Status">
            <OptionSelect label="Status" value={filters.status} options={statusOptions} onChange={set('status')} allLabel="All statuses" />
          </Section>
        )}
      </div>
    </BottomSheet>
  );
}

export const rangeLabel = (range) => {
  if (!range?.from && !range?.to) return null;
  if (range.from && range.to) return `${formatDatePadded(range.from)} – ${formatDatePadded(range.to)}`;
  return range.from ? `From ${formatDatePadded(range.from)}` : `Until ${formatDatePadded(range.to)}`;
};
