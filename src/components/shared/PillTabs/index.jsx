'use client';

import {
  Tabs, TabsList, TabsTrigger,
} from '@/components/ui/tabs';

const VARIANT_TRIGGER = {
  // Redesign 2026-12-26 (Pearl): 'pill' is an app segmented control — the active tab a raised white segment on a soft
  // track; 'chip' is a row of white chips, the active one a cocoa pill.
  pill: 'h-8 flex-1 shrink-0 whitespace-nowrap rounded-lg px-4 py-1.5 text-xs font-medium text-center transition-all duration-standard ease-premium active:scale-[0.97] '
    + 'data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:font-semibold '
    + 'data-[state=active]:shadow-[0_1px_0_rgba(255,255,255,0.9)_inset,0_4px_12px_-6px_rgba(40,30,28,0.25)] '
    + 'data-[state=inactive]:bg-transparent data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:text-foreground data-[state=inactive]:hover:bg-white/50',
  chip: 'h-9 flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-all duration-standard ease-premium active:scale-[0.97] '
    + 'data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-[0_6px_14px_-8px_rgba(90,65,63,0.7)] '
    + 'data-[state=inactive]:bg-card data-[state=inactive]:text-muted-foreground data-[state=inactive]:shadow-[inset_0_0_0_1px_var(--pearl-edge)] '
    + 'data-[state=inactive]:hover:text-foreground data-[state=inactive]:hover:shadow-[inset_0_0_0_1px_var(--pearl-edge-warm)]',
};

const VARIANT_LIST = {
  pill: 'gap-1 rounded-xl bg-[rgba(90,65,63,0.055)] p-1 shadow-[inset_0_1px_2px_rgba(40,30,28,0.05)]',
  chip: 'gap-1.5 bg-transparent p-0',
};

const VARIANT_LIST_WIDTH = {
  pill: 'w-full',
  chip: 'w-full min-w-0',
};

export default function PillTabs({
  tabs,
  value,
  onChange,
  getKey = (t) => t.key ?? t,
  getLabel = (t) => t.label ?? t,
  getIcon = (t) => t.icon,
  variant = 'pill',
  scrollable = false,
  className = '',
}) {
  return (
    <Tabs value={value} onValueChange={onChange}>
      <TabsList
        className={`h-auto group-data-horizontal/tabs:h-auto justify-start ${VARIANT_LIST_WIDTH[variant]} ${VARIANT_LIST[variant]} ${
          scrollable ? 'flex-nowrap overflow-x-auto scrollbar-none' : 'flex-wrap'
        } ${className}`}
      >
        {tabs.map((tab) => {
          const Icon = getIcon(tab);
          return (
            <TabsTrigger key={getKey(tab)} value={String(getKey(tab))} className={VARIANT_TRIGGER[variant]}>
              {Icon && <Icon className="w-3.5 h-3.5" />}
              {getLabel(tab)}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
