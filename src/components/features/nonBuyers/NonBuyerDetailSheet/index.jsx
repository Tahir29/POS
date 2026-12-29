'use client';

import { Phone, Mail, Ban, Footprints } from 'lucide-react';
import BottomSheet from '@/components/shared/BottomSheet';
import { Button } from '@/components/ui/button';
import { formatDatePadded } from '@/lib/dateUtils';
import { formatMobileWithCountryCode, toTelHref } from '@/lib/phoneFormat';
import PhoneLink from '@/components/shared/PhoneLink';
import { daysAgoLabel } from '@/components/features/nonBuyers/NonBuyerListItem';
import TakeFeedbackButton from '@/components/features/voc/TakeFeedbackButton';
import { CardHeader, Chip, Figure } from '@/components/features/buyers/buyersUi';

function fmtVisitedAt(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit',
  });
}

/**
 * @param {{ nonBuyer: object|null, isOpen: boolean, onClose: () => void }} props
 */
export default function NonBuyerDetailSheet({ nonBuyer, isOpen, onClose }) {
  const telHref = toTelHref(nonBuyer?.mobile);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={nonBuyer?.name || 'Unknown visitor'}
      footer={nonBuyer?.mobile ? (
        <div className="flex flex-col gap-2 sm:flex-row">
          <TakeFeedbackButton mobile={nonBuyer.mobile} name={nonBuyer.name} className="min-h-11 w-full rounded-xl sm:flex-1" />
          {telHref && (
            <Button asChild className="min-h-11 w-full gap-2 rounded-xl font-semibold shadow-[0_10px_24px_-14px_rgba(90,65,63,0.8)] sm:flex-1">
              <a href={telHref}>
                <Phone size={16} aria-hidden="true" />
                Call {formatMobileWithCountryCode(nonBuyer.mobile)}
              </a>
            </Button>
          )}
        </div>
      ) : null}
    >
      {/* Redesign 2026-12-29 (Pearl): who they are, three plain numbers, then their visits as
          a short timeline. Same data as before. */}
      {nonBuyer && (
        <div className="flex flex-col gap-4">
          <div className="app-card flex flex-col gap-3 rounded-2xl p-4">
            <CardHeader
              name={nonBuyer.name || 'Unknown visitor'}
              sub="Visited, has not bought yet"
              aside={<Chip tone="cocoa" icon={Footprints}>{nonBuyer.visitCount} visit{nonBuyer.visitCount !== 1 ? 's' : ''}</Chip>}
            />
            {(nonBuyer.mobile || nonBuyer.email) && (
              <div className="flex flex-col gap-1.5 border-t border-(--pearl-edge) pt-3 text-sm text-muted-foreground">
                {nonBuyer.mobile && (
                  <span className="flex items-center gap-2">
                    <Phone size={14} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
                    <PhoneLink phone={nonBuyer.mobile} />
                  </span>
                )}
                {nonBuyer.email && (
                  <span className="flex min-w-0 items-center gap-2">
                    <Mail size={14} className="shrink-0 text-muted-foreground/70" aria-hidden="true" />
                    <span className="truncate">{nonBuyer.email}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Figure label="Visits" value={nonBuyer.visitCount} />
            <Figure label="First visit" value={formatDatePadded(nonBuyer.firstVisitAt)} />
            <Figure
              label="Last visit"
              value={daysAgoLabel(nonBuyer.daysSinceLastVisit) ?? formatDatePadded(nonBuyer.lastVisitAt)}
            />
          </div>

          {nonBuyer.hasCancelledOrder && (
            <div className="flex items-center gap-2 rounded-xl bg-[#FAE6E3] px-3 py-2.5 text-sm font-medium text-[#86352E]">
              <Ban size={15} className="shrink-0" aria-hidden="true" />
              Placed an order that was cancelled
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h3 className="app-section-title">Visit history</h3>
            <ol className="relative flex flex-col gap-2 pl-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-0.5 before:rounded-full before:bg-primary/15">
              {nonBuyer.visits.map((visit) => (
                <li
                  key={visit.visitId}
                  className="relative flex flex-col gap-1 rounded-xl bg-white px-3 py-2.5 shadow-[inset_0_0_0_1px_var(--pearl-edge)]"
                >
                  <span className="absolute top-3.5 -left-[19px] size-2.5 rounded-full bg-primary ring-4 ring-background" aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">{fmtVisitedAt(visit.visitedAt)}</span>
                    {visit.source && <Chip tone="muted" className="shrink-0">{visit.source}</Chip>}
                  </div>
                  {visit.notes && (
                    <p className="text-xs text-muted-foreground">{visit.notes}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
