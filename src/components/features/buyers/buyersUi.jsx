'use client';

// Redesign 2026-12-29 (Pearl): shared looks for the Buyers and Non-Buyers modules — the
// customer card shell (same as orders/walk-ins), soft chips, number tiles, the glass search
// bar and pearl filter fields. Markup only; no data or behaviour lives here.

import { motion, useReducedMotion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';
import { cn } from '@/lib/utils';

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_PREMIUM } },
};

export const TONE = {
  cocoa: 'bg-[#F6EEEC] text-primary',
  green: 'bg-[#E2F3E8] text-[#145C37]',
  amber: 'bg-[#F8EBD5] text-[#6F4A1B]',
  rose: 'bg-[#FAE6E3] text-[#86352E]',
  blue: 'bg-[#E8EEF8] text-[#2F4A7A]',
  muted: 'bg-white text-muted-foreground shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
};

export const FIELD = 'h-11 w-full rounded-xl bg-white data-[size=default]:h-11';
export const PEARL_BTN = 'h-11 shrink-0 gap-2 rounded-xl border-(--pearl-edge) bg-white px-4 text-sm font-medium text-foreground shadow-[var(--pearl-shadow)] hover:bg-white hover:shadow-[var(--pearl-shadow-hover)]';

export function initialsOf(name) {
  const parts = (name ?? '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  if (!parts.length) return '?';
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

/** Tappable pearl card; `footer` renders as the soft band at the bottom. */
export function CustomerCard({ onSelect, children, footer, className }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className={cn('app-tile group flex w-full cursor-pointer flex-col overflow-hidden rounded-3xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
      variants={reduceMotion ? undefined : itemVariants}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      transition={{ duration: DURATION.micro, ease: EASE_PREMIUM }}
    >
      <div className="@container flex flex-1 flex-col gap-3 p-4">{children}</div>
      {footer && (
        <div className="border-t border-(--pearl-edge) bg-[#FBF8F6] px-4 py-3 transition-colors group-hover:bg-[#FDF8EF]">{footer}</div>
      )}
    </motion.div>
  );
}

/** Avatar + name + a second line (phone), with an optional chip on the right. */
export function CardHeader({ name, sub, aside }) {
  return (
    <div className="flex items-start gap-3">
      <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold tracking-wide">
        {initialsOf(name)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold leading-tight text-foreground" title={name || undefined}>{name || '—'}</p>
        {sub && <div className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</div>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}

export function Chip({ tone = 'cocoa', icon: Icon, children, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold', TONE[tone], className)}>
      {Icon && <Icon size={11} aria-hidden="true" />}
      {children}
    </span>
  );
}

/** Small labelled number, used in the card's key-figures row and the detail sheets. */
export function Figure({ label, value, hint, className }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-0.5 rounded-xl bg-[#FBF8F6] px-3 py-2 shadow-[inset_0_0_0_1px_var(--pearl-edge)]', className)}>
      <span className="truncate text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="truncate text-sm font-semibold tabular-nums text-foreground">{value}</span>
      {hint && <span className="truncate text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function SearchField({ value, onChange, onClear, placeholder, label, className }) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="text"
        inputMode="search"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="h-11 w-full rounded-xl bg-white data-[size=default]:h-11 pl-9 pr-9"
        aria-label={label}
      />
      {value?.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function FilterSelect({ label, value, onChange, options, hint, placeholder }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-foreground">{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className={FIELD} aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-72 overflow-y-auto">
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </div>
  );
}

export function ActiveDot({ show, className }) {
  return show ? <span className={cn('size-2 rounded-full bg-primary', className)} aria-hidden="true" /> : null;
}
