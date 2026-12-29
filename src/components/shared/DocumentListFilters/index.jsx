'use client';

import { Download, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import BottomSheet from '@/components/shared/BottomSheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { todayDateString } from '@/lib/dateUtils';

// Redesign 2026-12-29 (Pearl): the same buttons as Schemes and the rest of the POS —
// white rounded buttons with a pearl edge, a cocoa count badge on Filters, a dark-glass
// floating bar on phones, and rounded footer buttons in the sheet. Behaviour unchanged.
const PEARL_BTN = 'h-11 shrink-0 gap-2 rounded-xl border-(--pearl-edge) bg-white px-4 text-sm font-medium text-foreground shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]';
const FIELD = 'h-11 w-full rounded-xl bg-white';
const SHEET_FOOTER_CLS = 'p-3';

function SheetFooter({ onClearAll, onApply }) {
  return (
    <div className="grid grid-cols-[1fr_2fr] gap-3">
      <Button type="button" variant="outline" className="h-12 rounded-xl bg-white" onClick={onClearAll}>
        Clear All
      </Button>
      <Button type="button" className="h-12 rounded-xl font-semibold shadow-[0_10px_24px_-12px_rgba(90,65,63,0.7)]" onClick={onApply}>
        Apply Filters
      </Button>
    </div>
  );
}
export { SheetFooter as FiltersSheetFooter, SHEET_FOOTER_CLS as FILTERS_SHEET_FOOTER_CLS };

export function DocumentSearchInput({ value, onChange, onClear, placeholder, label, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="h-11 w-full rounded-xl bg-white pl-9 pr-9"
        aria-label={label}
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center h-7 w-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function ActiveDot({ show }) {
  return show ? <span className="size-2 rounded-full bg-background" aria-hidden="true" /> : null;
}

function CountBadge({ count }) {
  return count > 0 ? (
    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground tabular-nums">
      {count}
    </span>
  ) : null;
}

/** Desktop header: search, Filters (opens the sheet), one action button and Clear. Hidden on phones. */
export function ListFiltersHeader({ search, filterCount, onOpenFilters, action, onClearAll, hasFilters }) {
  const ActionIcon = action?.icon;
  return (
    <div className="hidden md:flex items-center gap-2">
      <DocumentSearchInput {...search} className="flex-1 min-w-0" />
      <Button type="button" variant="outline" onClick={onOpenFilters} className={PEARL_BTN}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters
        <CountBadge count={filterCount} />
      </Button>
      {action && (
        <Button type="button" variant="outline" onClick={action.onClick} disabled={action.busy || action.disabled} className={PEARL_BTN}>
          {action.busy && !action.spinIcon ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <ActionIcon size={14} className={action.busy ? 'animate-spin' : ''} aria-hidden="true" />}
          {action.label}
        </Button>
      )}
      {hasFilters && (
        <Button type="button" variant="ghost" onClick={onClearAll} className="h-11 shrink-0 gap-1.5 rounded-xl px-3 text-muted-foreground hover:bg-white/70 hover:text-foreground" aria-label="Clear all filters">
          <X size={14} aria-hidden="true" />
          Clear
        </Button>
      )}
    </div>
  );
}

/** Floating pill on phones: one action + Filter, so the list keeps the whole screen. */
export function ListMobileFilterBar({ hasActiveFilters, onOpenFilters, action }) {
  const ActionIcon = action?.icon;
  return (
    <div className="md:hidden fixed inset-x-0 bottom-4 z-30 flex justify-center pointer-events-none">
      <div className="sidebar-glass pointer-events-auto flex items-stretch overflow-hidden rounded-full text-background shadow-[0_14px_32px_-12px_rgba(40,30,28,0.55)]">
        {action && (
          <>
            <button
              type="button"
              onClick={action.onClick}
              disabled={action.busy || action.disabled}
              aria-label={action.label}
              className="flex items-center gap-2 px-6 py-3 text-sm font-medium active:bg-white/10 disabled:opacity-60"
            >
              {action.busy && !action.spinIcon ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <ActionIcon size={16} className={action.busy ? 'animate-spin' : ''} aria-hidden="true" />}
              {action.shortLabel ?? action.label}
            </button>
            <div className="w-px my-2 bg-background/25" aria-hidden="true" />
          </>
        )}
        <button type="button" onClick={onOpenFilters} className="flex items-center gap-2 px-6 py-3 text-sm font-medium active:bg-white/10">
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filter
          <ActiveDot show={hasActiveFilters} />
        </button>
      </div>
    </div>
  );
}

const downloadAction = (onDownload, isDownloading, downloadDisabled) => ({
  label: 'Download Excel', shortLabel: 'Excel', icon: Download,
  onClick: onDownload, busy: isDownloading, disabled: downloadDisabled,
});

export function DocumentFiltersHeader({ onDownload, isDownloading, downloadDisabled, ...rest }) {
  return <ListFiltersHeader {...rest} action={downloadAction(onDownload, isDownloading, downloadDisabled)} />;
}

export function DocumentMobileFilterBar({ onDownload, isDownloading, downloadDisabled, ...rest }) {
  return <ListMobileFilterBar {...rest} action={downloadAction(onDownload, isDownloading, downloadDisabled)} />;
}

/**
 * Filters sheet for the Orders / Invoices lists: search (phones only — desktop keeps it in the header),
 * date range, optional status, and the ₹0 freebie toggle.
 */
export function DocumentFiltersSheet({
  isOpen, onClose, onClearAll, search,
  fromDate, toDate, onFromDateChange, onToDateChange,
  status, workflow, hideFreebies, onHideFreebiesChange,
}) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Filters"
      footerClassName={SHEET_FOOTER_CLS}
      footer={<SheetFooter onClearAll={onClearAll} onApply={onClose} />}
    >
      <div className="flex flex-col gap-5">
        <div className="md:hidden">
          <DocumentSearchInput {...search} />
        </div>

        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-foreground">Date</h3>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={fromDate}
              max={todayDateString()}
              onChange={(e) => onFromDateChange(e.target.value)}
              aria-label="From date"
              className="h-11 min-w-0 flex-1 rounded-xl bg-white"
            />
            <span className="text-muted-foreground text-sm shrink-0">to</span>
            <Input
              type="date"
              value={toDate}
              max={todayDateString()}
              onChange={(e) => onToDateChange(e.target.value)}
              aria-label="To date"
              className="h-11 min-w-0 flex-1 rounded-xl bg-white"
            />
            {(fromDate || toDate) && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => { onFromDateChange(''); onToDateChange(''); }}
                aria-label="Clear date filter"
                className="h-11 w-11 shrink-0 rounded-xl bg-white"
              >
                <X size={14} aria-hidden="true" />
              </Button>
            )}
          </div>
        </section>

        {status && (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Status</h3>
            <Select value={status.value || 'all'} onValueChange={(v) => status.onChange(v === 'all' ? '' : v)}>
              <SelectTrigger className={FIELD} aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value="all">All statuses</SelectItem>
                {status.options.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </section>
        )}

        {workflow && (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold text-foreground">Workflow stage</h3>
            <Select value={workflow.value || 'all'} onValueChange={(v) => workflow.onChange(v === 'all' ? '' : v)}>
              <SelectTrigger className={FIELD} aria-label="Filter by workflow stage">
                <SelectValue placeholder="All orders" />
              </SelectTrigger>
              <SelectContent align="start" className="max-h-72">
                <SelectItem value="all">All orders</SelectItem>
                {workflow.options.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {workflow.isLoading && <p className="text-xs text-muted-foreground">Loading workflow stages…</p>}
          </section>
        )}

        <label className="flex min-h-11 items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
          <span className="flex flex-col">
            <span className="text-sm font-medium text-foreground">Hide ₹0 freebies</span>
            <span className="text-xs text-muted-foreground">Leaves out bills with a ₹0 total</span>
          </span>
          <Switch checked={hideFreebies} onCheckedChange={onHideFreebiesChange} aria-label="Hide ₹0 freebie bills" />
        </label>
      </div>
    </BottomSheet>
  );
}
