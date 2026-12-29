'use client';

// Redesign 2026-12-29 (Pearl): a gold summary card on top (order no, status, stage,
// progress, total), then quick facts, customer, items, payment, the lifecycle and the
// activity log as pearl cards. Same data and fields as before; UI only.

import {
  AlertTriangle, CalendarClock, CalendarPlus, CreditCard, FileText, Hash, Mail, MapPin, Phone, RefreshCcw,
} from 'lucide-react';
import BottomSheet from '@/components/shared/BottomSheet';
import PhoneLink from '@/components/shared/PhoneLink';
import WorkflowStatusBadge from './WorkflowStatusBadge';
import WorkflowSubStage from './WorkflowSubStage';
import WorkflowLifecycleStepper from './WorkflowLifecycleStepper';
import { StageLine, StageProgress, initialsOf } from './WorkflowOrderListItem';
import { formatAmountOrNull } from '@/lib/priceUtils';
import { workflowSourceLabel } from '@/lib/workflow/workflowConstants';
import { formatDateTime } from '@/lib/dateUtils';

function Row({ label, value, bold }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className={`min-w-0 break-words text-right ${bold ? 'font-semibold text-foreground' : 'font-medium text-foreground'}`}>{value}</span>
    </div>
  );
}

function Card({ title, meta, children }) {
  return (
    <section className="app-card flex flex-col gap-3 rounded-2xl p-4">
      {title && (
        <div className="flex items-center justify-between gap-2">
          <h3 className="app-section-title text-[13px]">{title}</h3>
          {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

function Fact({ icon: Icon, label, value }) {
  if (value === null || value === undefined || value === '') return null;
  return (
    <div className="flex min-w-0 items-start gap-2.5 rounded-xl bg-[#FBF8F6] p-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
      <Icon size={14} className="mt-0.5 shrink-0 text-primary/60" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[11px] text-muted-foreground">{label}</p>
        <p className="break-words text-[13px] font-medium text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function WorkflowOrderDetailSheet({ order, isOpen, onClose }) {
  const address = order?.shipping_address;
  const addressText = address
    ? [address.address1, address.city, address.province, address.zip].filter(Boolean).join(', ')
    : null;
  const fin = order?.financials ?? {};
  const logs = order?.timeline_logs ?? [];
  const delayed = !!order?.sub_stage?.delayed;
  const itemCount = (order?.items ?? []).reduce((n, i) => n + (Number(i.quantity) || 1), 0);
  const total = formatAmountOrNull(fin.total ?? order?.total_amount);

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title="Order Status" maxWidth="max-w-lg">
      {order && (
        <div className="flex flex-col gap-4 text-sm">
          {/* Summary */}
          <div className="rates-card flex flex-col gap-3 rounded-2xl p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E4A1C]">{workflowSourceLabel(order)}</p>
                <p className="mt-0.5 break-words text-base font-semibold text-foreground">
                  {order.erp_document_no ?? 'Not in OrnaVerse yet'}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <WorkflowStatusBadge status={order.status} size="md" />
                {delayed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#FAE6E3] px-2 py-0.5 text-[10px] font-semibold text-[#86352E]">
                    <AlertTriangle size={10} aria-hidden="true" /> Delayed
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 rounded-xl bg-white/70 p-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.25)]">
              <StageLine stageKey={order.current_step} />
              <WorkflowSubStage subStage={order.sub_stage} />
              <StageProgress stageKey={order.current_step} />
            </div>

            {total && (
              <div className="flex items-end justify-between gap-3 border-t border-[rgba(201,162,107,0.3)] pt-3">
                <span className="text-xs text-muted-foreground">Order total</span>
                <span className="text-xl font-semibold tabular-nums text-foreground">{total}</span>
              </div>
            )}
          </div>

          {/* Quick facts */}
          <div className="grid grid-cols-2 gap-2">
            <Fact icon={Hash} label="PO No." value={order.po_number} />
            <Fact icon={CalendarPlus} label="Created" value={formatDateTime(order.created_at)} />
            <Fact icon={CalendarClock} label="Last updated" value={formatDateTime(order.updated_at)} />
            <Fact icon={CreditCard} label="Payment" value={order.payment_mode} />
            <Fact icon={RefreshCcw} label="ERP sync" value={order.erp_sync?.status ? order.erp_sync.status.replace(/^\w/, (c) => c.toUpperCase()) : null} />
          </div>

          {/* Customer */}
          <Card title="Customer">
            <div className="flex items-center gap-3">
              <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                {initialsOf(order.customer?.name)}
              </span>
              <p className="min-w-0 break-words text-[15px] font-semibold text-foreground">{order.customer?.name || '—'}</p>
            </div>
            {(order.customer?.phone || order.customer?.email || addressText) && (
              <div className="flex flex-col gap-2 text-[13px]">
                {order.customer?.phone && (
                  <span className="flex items-center gap-2"><Phone size={13} className="shrink-0 text-muted-foreground" aria-hidden="true" /><PhoneLink phone={order.customer.phone} /></span>
                )}
                {order.customer?.email && (
                  <span className="flex min-w-0 items-center gap-2"><Mail size={13} className="shrink-0 text-muted-foreground" aria-hidden="true" /><span className="min-w-0 break-all">{order.customer.email}</span></span>
                )}
                {addressText && (
                  <span className="flex items-start gap-2"><MapPin size={13} className="mt-0.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="min-w-0 break-words">{addressText}</span></span>
                )}
              </div>
            )}
          </Card>

          {/* Items */}
          {order.items?.length > 0 && (
            <Card title="Items" meta={`${itemCount} piece${itemCount !== 1 ? 's' : ''}`}>
              <div className="flex flex-col gap-2">
                {order.items.map((item, i) => (
                  <div key={`${item.sku}-${i}`} className="flex items-center justify-between gap-3 rounded-xl bg-[#FBF8F6] p-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {item.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element -- small remote thumbnail from the website CDN
                        <img src={item.image_url} alt="" className="size-12 shrink-0 rounded-lg bg-white object-cover shadow-[inset_0_0_0_1px_var(--pearl-edge)]" loading="lazy" />
                      ) : (
                        <span className="brand-coin flex size-12 shrink-0 items-center justify-center rounded-lg"><FileText size={16} aria-hidden="true" /></span>
                      )}
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-[13px] font-medium text-foreground">{item.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {[item.sku, `Qty ${item.quantity ?? 1}`, item.variant_title].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums text-foreground">{formatAmountOrNull(item.price)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Payment */}
          <Card title="Payment">
            <div className="flex flex-col gap-2 text-[13px]">
              <Row label="Sub total" value={formatAmountOrNull(fin.subtotal)} />
              <Row label="Discount" value={fin.discounts ? `− ${formatAmountOrNull(fin.discounts)}` : null} />
              <Row label="Paid" value={formatAmountOrNull(fin.paid)} />
              <Row label="Outstanding" value={fin.outstanding ? formatAmountOrNull(fin.outstanding) : null} bold />
            </div>
            {total && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[linear-gradient(135deg,#FDF8EF,#F6E9D0)] px-4 py-3 shadow-[inset_0_0_0_1px_rgba(201,162,107,0.3)]">
                <span className="text-sm font-semibold text-[#6E4A1C]">Total</span>
                <span className="text-lg font-semibold tabular-nums text-foreground">{total}</span>
              </div>
            )}
          </Card>

          {order.narration && (
            <Card title="Notes">
              <p className="whitespace-pre-line text-[13px] text-foreground/80">{order.narration}</p>
            </Card>
          )}

          <Card title="Lifecycle">
            <WorkflowLifecycleStepper key={order.id} order={order} />
          </Card>

          {logs.length > 0 && (
            <Card title="Activity" meta={`${logs.length} update${logs.length !== 1 ? 's' : ''}`}>
              <ol className="flex flex-col gap-3 border-l border-(--pearl-edge) pl-4">
                {logs.map((log, i) => (
                  <li key={i} className="relative flex flex-col gap-0.5 text-[13px] before:absolute before:-left-[21px] before:top-1.5 before:size-2.5 before:rounded-full before:bg-primary/70 before:ring-[3px] before:ring-white">
                    <span className="font-medium text-foreground">{log.action}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {[formatDateTime(log.timestamp), log.user, log.role].filter(Boolean).join(' · ')}
                    </span>
                    {log.notes && <span className="text-xs text-muted-foreground">{log.notes}</span>}
                  </li>
                ))}
              </ol>
            </Card>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
