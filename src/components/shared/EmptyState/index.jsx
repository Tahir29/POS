import { PackageOpen } from 'lucide-react';
import { cn } from '@/lib/utils';

// @param {{ icon?: React.ElementType, title: string, description?: string, action?: React.ReactNode, className?: string }} props
export default function EmptyState({
  icon: Icon = PackageOpen,
  title,
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-4',
        // Redesign 2026-12-26 (Pearl): a soft pearl panel with a gently floating icon badge (was a dashed box).
        'rounded-2xl bg-white/50 shadow-[inset_0_0_0_1px_var(--pearl-edge)]',
        'px-6 py-12 text-center',
        className
      )}
      role="status"
      aria-label={title}
    >
      <div className="app-icon-badge size-16 animate-[empty-float_4s_ease-in-out_infinite]">
        <Icon
          size={28}
          className="text-primary/60"
          aria-hidden="true"
          strokeWidth={1.5}
        />
      </div>

      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description && (
          <p className="text-xs text-muted-foreground max-w-xs">
            {description}
          </p>
        )}
      </div>

      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}