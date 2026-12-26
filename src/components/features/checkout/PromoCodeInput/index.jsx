'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import BottomSheet from '@/components/shared/BottomSheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

/**
 * @param {{
 *   onApply: (code: string, overrideAmount: number|null) => void,
 *   isValidating?: boolean,
 *   disabled?: boolean,
 *   triggerClassName?: string,
 * }} props
 */
export default function PromoCodeInput({
  onApply, isValidating, disabled = false, triggerClassName = 'w-full',
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [overrideAmount, setOverrideAmount] = useState('');

  const isDisabled = disabled || isValidating;

  const reset = () => {
    setCode('');
    setOverrideAmount('');
  };

  const handleOpenChange = (next) => {
    if (!next) reset();
    setOpen(next);
  };

  const handleApply = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || isDisabled) return;
    const override = overrideAmount.trim() === '' ? null : Number(overrideAmount);
    onApply(trimmed, override);
    setOpen(false);
    reset();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleApply();
    }
  };

  return (
    <div className={triggerClassName}>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        disabled={isDisabled}
        className="h-auto min-h-9 w-full justify-center gap-2 whitespace-nowrap py-2 text-center text-xs font-semibold leading-tight border-(--pearl-edge) bg-white hover:border-primary/25 hover:bg-[#FBF7F5] hover:shadow-[var(--pearl-shadow-hover)] disabled:opacity-100 sm:text-sm"
      >
        Enter Promo
      </Button>

      <BottomSheet
        isOpen={open}
        onClose={() => handleOpenChange(false)}
        title="Enter Promo Code"
        footer={
          // Redesign 2026-12-26: the two buttons share the full width (Apply twice Cancel).
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <Button type="button" variant="outline" className="h-12 rounded-xl text-sm font-semibold" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              className="h-12 rounded-xl text-sm font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)]"
              disabled={!code.trim() || isDisabled}
              onClick={handleApply}
            >
              {isValidating ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                'Apply'
              )}
            </Button>
          </div>
        }
      >
        <p className="mb-4 text-sm text-muted-foreground">
          Enter a promo code, optionally with an override amount.
        </p>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-foreground">Promo code</span>
          <Input
            type="text"
            inputMode="text"
            autoCapitalize="characters"
            placeholder="e.g. DIAMOND25"
            aria-label="Promo code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isDisabled}
            className="h-12 rounded-xl bg-white text-base font-semibold tracking-wide uppercase placeholder:font-normal placeholder:normal-case placeholder:tracking-normal"
            autoFocus
          />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-foreground">
              Override amount <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <Input
              type="number"
              inputMode="decimal"
              placeholder="₹ 0"
              aria-label="Override amount"
              value={overrideAmount}
              onChange={(e) => setOverrideAmount(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isDisabled}
              className="h-12 rounded-xl bg-white text-base tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
          </label>
        </div>
      </BottomSheet>
    </div>
  );
}
