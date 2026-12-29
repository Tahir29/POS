'use client';

import { FileText, ClipboardList, UserRound } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

const DOCUMENT_TYPES = [
  { value: 'invoice', label: 'Invoice', icon: FileText },
  { value: 'order',   label: 'Order',   icon: ClipboardList },
];

/**
 * @param {{
 *   documentTypes: string[], onToggleDocumentType: (value: string) => void,
 *   hasActiveFilters: boolean, onClearFilters: () => void,
 *   isSuperAdmin: boolean, availableStores: object[],
 *   storeFilter: string, onStoreFilterChange: (value: string) => void,
 *   salesPersons: string[], salesPerson: string, onSalesPersonChange: (value: string) => void,
 * }} props
 */
export default function BuyersFilterPanel({
  documentTypes,
  onToggleDocumentType,
  hasActiveFilters,
  onClearFilters,
  isSuperAdmin,
  availableStores,
  storeFilter,
  onStoreFilterChange,
  salesPersons = [],
  salesPerson = 'all',
  onSalesPersonChange,
}) {
  return (
    <div className="flex flex-col gap-5">
      {hasActiveFilters && (
        <button
          type="button"
          onClick={onClearFilters}
          className="self-end rounded-full px-2 py-1 text-xs font-semibold text-primary hover:bg-[#F6EEEC]"
        >
          Clear all
        </button>
      )}

      {isSuperAdmin && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold text-foreground">Store</span>
          <Select value={storeFilter} onValueChange={onStoreFilterChange}>
            <SelectTrigger className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11">
              <SelectValue placeholder="All stores" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stores</SelectItem>
              {availableStores.map((store) => (
                <SelectItem key={store.company_id} value={String(store.company_id)}>
                  {store.mailing_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-foreground">Jewelry Consultant</span>
        <Select value={salesPerson} onValueChange={onSalesPersonChange}>
          <SelectTrigger className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11" aria-label="Jewelry Consultant">
            <SelectValue placeholder="All jewelry consultants" />
          </SelectTrigger>
          <SelectContent className="max-h-72 overflow-y-auto">
            <SelectItem value="all">All jewelry consultants</SelectItem>
            {salesPersons.map((name) => (
              <SelectItem key={name} value={name}>
                <span className="flex items-center gap-2">
                  <UserRound size={14} className="text-muted-foreground" aria-hidden="true" />
                  {name}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {salesPersons.length === 0 && (
          <span className="text-xs text-muted-foreground">No jewelry consultant names recorded for this store yet.</span>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-foreground">Document Type</span>
        <div className="grid grid-cols-2 gap-2">
          {DOCUMENT_TYPES.map(({ value, label, icon: Icon }) => (
            <Label
              key={value}
              htmlFor={`doc-type-${value}`}
              className={`flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                documentTypes.includes(value) ? 'border-primary bg-[#F6EEEC] text-primary' : 'border-(--pearl-edge) bg-white text-foreground hover:bg-[#FBF8F6]'
              }`}
            >
              <Checkbox
                id={`doc-type-${value}`}
                checked={documentTypes.includes(value)}
                onCheckedChange={() => onToggleDocumentType(value)}
              />
              <Icon size={14} className="text-muted-foreground" aria-hidden="true" />
              {label}
            </Label>
          ))}
        </div>
      </div>
    </div>
  );
}
