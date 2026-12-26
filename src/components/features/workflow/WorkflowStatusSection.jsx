'use client';

import InlineLoader from '@/components/shared/InlineLoader';
import WorkflowStageBadge from './WorkflowStageBadge';
import WorkflowStatusBadge from './WorkflowStatusBadge';
import WorkflowLifecycleStepper from './WorkflowLifecycleStepper';
import { useWorkflowOrderByDocument } from '@/hooks/workflow/useOrderWorkflowStatus';
import { formatDateTime } from '@/lib/dateUtils';

/** Full workflow-panel status of one OrnaVerse order: current stage, every stage with its details, and the activity log. */
export default function WorkflowStatusSection({ documentNo }) {
  const { workflowOrder: order, isLoading, error } = useWorkflowOrderByDocument(documentNo);

  if (isLoading) return <InlineLoader label="Loading order status…" />;
  if (error || !order) return null;

  const logs = order.timeline_logs ?? [];

  return (
    <section className="flex flex-col gap-3 app-card p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="app-section-title">Order status</span>
        {order.updated_at && <span className="text-xs text-muted-foreground">Updated {formatDateTime(order.updated_at)}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <WorkflowStageBadge stageKey={order.current_step} className="text-xs" />
        <WorkflowStatusBadge status={order.status} />
        {order.order_number && <span className="text-xs text-muted-foreground">{order.order_number}</span>}
      </div>

      <WorkflowLifecycleStepper key={order.id} order={order} />

      {logs.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-(--pearl-edge) pt-3">
          <span className="app-section-title text-[13px]">Activity</span>
          <ol className="flex flex-col gap-2.5 border-l border-(--pearl-edge) pl-3">
            {logs.map((log, i) => (
              <li key={i} className="relative flex flex-col gap-0.5 before:absolute before:-left-[17px] before:top-1.5 before:size-2 before:rounded-full before:bg-[#D9B57A] before:ring-2 before:ring-white">
                <span className="text-foreground">{log.action}</span>
                <span className="text-xs text-muted-foreground">
                  {[formatDateTime(log.timestamp), log.user, log.role].filter(Boolean).join(' · ')}
                </span>
                {log.notes && <span className="text-xs text-muted-foreground">{log.notes}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
