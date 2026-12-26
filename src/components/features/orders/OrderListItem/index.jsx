'use client';

import { UserCheck, Store, PackageCheck } from 'lucide-react';
import DocumentCard from '@/components/shared/DocumentCard';
import PaymentStatusBadge, { mapOrderStatus } from '@/components/shared/PaymentStatusBadge';
import WorkflowStageBadge from '@/components/features/workflow/WorkflowStageBadge';
import WorkflowSubStage from '@/components/features/workflow/WorkflowSubStage';

/**
 * @param {{
 *   order: { orderNo, orderDate, customerName, totalAmount, status, companyName },
 *   onSelect: () => void,
 * }} props
 */
export default function OrderListItem({ order, onSelect, readyLines = null, workflow = null }) {
  const { orderNo, orderDate, customerName, totalAmount, status, companyName } = order;
  const jcName = order.salesPersonName ?? order.raw?.employee_name ?? null;
  const reservedSkus = (readyLines ?? []).map((l) => l.sku).filter(Boolean);

  return (
    <DocumentCard
      onSelect={onSelect}
      docNo={orderNo || 'Order'}
      status={status && <PaymentStatusBadge status={mapOrderStatus(status)} size="sm" />}
      customerName={customerName}
      date={orderDate}
      chips={(readyLines?.length > 0 || workflow?.current_step) && (
        <>
          {readyLines?.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E2F3E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#145C37] shadow-[inset_0_0_0_1px_rgba(31,157,91,0.22)]">
              <PackageCheck size={12} aria-hidden="true" /> Ready to bill
            </span>
          )}
          {workflow?.current_step && (
            <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <WorkflowStageBadge stageKey={workflow.current_step} />
              <WorkflowSubStage subStage={workflow.sub_stage} />
            </span>
          )}
        </>
      )}
      meta={[
        reservedSkus.length > 0 && { icon: PackageCheck, text: `Reserved ${reservedSkus.join(', ')}` },
        companyName && { icon: Store, text: companyName },
        jcName && { icon: UserCheck, text: `JC: ${jcName}` },
      ]}
      amountLabel="Order value"
      amount={totalAmount}
    />
  );
}
