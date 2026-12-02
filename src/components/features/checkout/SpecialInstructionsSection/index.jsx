'use client';

import { NotebookPen } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

// OrnaVerse keeps special instructions per line (POS.OrderItemsRow /
// POS.InvoiceItemsRow special_instructions — the "Special Instruction" column
// on its own order screen). The POS takes one note per document and
// useCreateOrder / useCreateInvoice copy it onto every line. Not shown for a Reserve.
export const SPECIAL_INSTRUCTIONS_MAX_LENGTH = 500;

/**
 * @param {{ value: string, onChange: (value: string) => void, disabled?: boolean }} props
 */
export default function SpecialInstructionsSection({ value, onChange, disabled = false }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
        <NotebookPen size={16} className="text-accent shrink-0" aria-hidden="true" />
        <label htmlFor="special-instructions">Special Instructions</label>
        <span className="text-muted-foreground font-normal text-xs">(optional)</span>
      </h2>
      <Textarea
        id="special-instructions"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={SPECIAL_INSTRUCTIONS_MAX_LENGTH}
        disabled={disabled}
        rows={3}
        placeholder="E.g. engrave initials inside the band, deliver before 20 Dec, customer wants a matte finish"
        className="resize-none"
      />
      <p className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span>Saved on every item of this order/invoice in OrnaVerse.</span>
        <span className="shrink-0 tabular-nums">{value.length}/{SPECIAL_INSTRUCTIONS_MAX_LENGTH}</span>
      </p>
    </section>
  );
}
