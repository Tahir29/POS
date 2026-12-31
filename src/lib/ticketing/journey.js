// The custom-order journey a ticket goes through, as the store sees it (redesign 2026-12-31): six stages, the one a
// ticket is at, and what happens next. Display only — worked out from the same statuses the ticket already has.
import { TICKET_STATUS as S } from './constants';

export const TICKET_JOURNEY = [
  { key: 'estimate', label: 'Estimate',        statuses: [S.AWAITING_G2D, S.G2D_NOT_POSSIBLE, S.G2D_RETURNED] },
  { key: 'approval', label: 'Customer OK',     statuses: [S.G2D_SHARED] },
  { key: 'confirm',  label: 'Order & advance', statuses: [S.G2D_APPROVED, S.READY_TO_CONFIRM] },
  { key: 'cad',      label: 'CAD design',      statuses: [S.AWAITING_CAD, S.AWAITING_CUSTOMER_FEEDBACK, S.IN_PROGRESS] },
  { key: 'final',    label: 'Final details',   statuses: [S.AWAITING_FINAL, S.FINAL_RECEIVED] },
  { key: 'placed',   label: 'Order placed',    statuses: [S.ORDER_PLACED] },
];

const stepOfStatus = (status) => TICKET_JOURNEY.findIndex((s) => s.statuses.includes(status));

/**
 * The journey stage (0-based) a ticket is at, or -1 when cancelled. A multi-product ticket is as far as its least
 * advanced active product (the order is placed once, for all of them).
 */
export function journeyStep(ticket) {
  if (!ticket || ticket.status === S.CANCELLED) return -1;
  const own = stepOfStatus(ticket.status);
  if (!Array.isArray(ticket.items) || ticket.status !== S.IN_PROGRESS) return own;
  const steps = ticket.items.filter((i) => i.status !== S.CANCELLED).map((i) => stepOfStatus(i.status)).filter((n) => n >= 0);
  return steps.length ? Math.min(...steps) : own;
}

// What happens next at each status, in plain words. `store: true` = it is the store's move.
const NEXT = {
  [S.AWAITING_G2D]:               { text: 'CAD team is preparing the estimate' },
  [S.G2D_NOT_POSSIBLE]:           { text: 'Revise the request and resubmit it', store: true },
  [S.G2D_RETURNED]:               { text: 'Correct the request and resubmit it', store: true },
  [S.G2D_SHARED]:                 { text: "Share the estimate with the customer and record their answer", store: true },
  [S.G2D_APPROVED]:               { text: 'Confirm the order and take the advance', store: true },
  [S.READY_TO_CONFIRM]:           { text: 'Confirm the order and take the advance', store: true },
  [S.AWAITING_CAD]:               { text: 'CAD team is working on the design' },
  [S.AWAITING_CUSTOMER_FEEDBACK]: { text: "Show the CAD design to the customer and record their answer", store: true },
  [S.AWAITING_FINAL]:             { text: 'CAD team is preparing the final details (SKU)' },
  [S.FINAL_RECEIVED]:             { text: 'Final details are in: place the order', store: true },
};

/** { text, store } for the ticket's next step, or null when the ticket is closed. */
export function nextStep(ticket) {
  if (!ticket || ticket.status === S.CANCELLED || ticket.status === S.ORDER_PLACED) return null;
  if (NEXT[ticket.status]) return NEXT[ticket.status];
  // Multi-product ticket in progress: the first product waiting on the store, else the first waiting on CAD.
  const active = (ticket.items ?? []).filter((i) => i.status !== S.CANCELLED);
  const storeItem = active.find((i) => NEXT[i.status]?.store && i.status !== S.G2D_APPROVED);
  const pick = storeItem ?? active.find((i) => NEXT[i.status] && !NEXT[i.status].store) ?? active.find((i) => NEXT[i.status]);
  if (!pick) return null;
  if (active.length < 2) return NEXT[pick.status];
  const n = String(pick.item_id ?? '').split('-').at(-1);
  return { ...NEXT[pick.status], text: `Product ${n}: ${NEXT[pick.status].text.charAt(0).toLowerCase()}${NEXT[pick.status].text.slice(1)}` };
}
