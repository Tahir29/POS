'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Trash2, Coins, Store, ChevronDown, Loader2 } from 'lucide-react';
import Logo from '@/components/shared/Logo';
import ProductStockTag from '@/components/features/products/ProductStockTag';
import CartItemQuantityControl from '@/components/features/cart/CartItemQuantityControl';
import PriceBreakdown from '@/components/features/products/PriceBreakdown';
import CrossStoreStockPanel from '@/components/features/products/CrossStoreStockPanel';
import MakeToOrderToggle from '@/components/features/cart/MakeToOrderToggle';
import { useStockByStores } from '@/hooks/products/useStockByStores';
import { selectFreeGiftDiscoveryPromoCode } from '@/store/slices/uiSlice';
import { cn } from '@/lib/utils';
import { resolveImageSrc } from '@/lib/resolveImageSrc';
import { isShopifyImageUrl, shopifyImageLoader } from '@/lib/shopifyImageLoader';

/**
 * @param {{
 *   item: object,
 *   onUpdateQuantity?: (item: object, quantity: number) => void,
 *   onRemove?: (item: object, displayQuantity?: number) => void,
 *   readOnly?: boolean,
 *   priced?: { lineTotal: number, unitPrice: number, discount: number, skus: string[], breakdown: object } | null,
 *   showPriceBreakdown?: boolean,
 *   showComponentDetails?: boolean,
 *   displayQuantity?: number,
 *   onToggleMakeToOrder?: (item: object, makeToOrder: boolean) => void,
 * }} props
 */
export default function CartItemRow({
  item, onUpdateQuantity, onRemove, readOnly = false, priced = null, showPriceBreakdown = false,
  showComponentDetails = false, showStockAcrossStores = false, displayQuantity = item.quantity,
  onToggleMakeToOrder,
}) {
  const router = useRouter();
  const [imgError, setImgError] = useState(false);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  const [stockPanelOpen, setStockPanelOpen] = useState(false);
  const {
    data: storeStocks, isLoading: stockLoading, isError: stockError, refetch: refetchStock,
  } = useStockByStores(showStockAcrossStores && stockPanelOpen ? item.itemId : null, { noCache: true });

  // While DiscountSection is still working out this free-gift line's real
  // entitlement (see its own quantity-discovery effect), showing its
  // in-flight quantity — applyPromo's starting 1, then the stock-probe
  // ceiling, before the final trim — reads as a bug ("the count isn't being
  // calculated"), reported directly twice (2026-10-08). Show a plain loading
  // state instead for exactly this line until it settles.
  const discoveringPromoCode = useSelector(selectFreeGiftDiscoveryPromoCode);
  const isDiscoveringQuantity = item.freeGiftPromoCode != null && item.freeGiftPromoCode === discoveringPromoCode;

  const unitPrice = priced ? priced.unitPrice : item.unitPrice;
  const lineTotal = priced ? priced.lineTotal : item.unitPrice * displayQuantity;
  const imageSrc = resolveImageSrc(item.image);
  const showImage = imageSrc && !imgError;

  const canViewProduct = !!item.itemId && !item.customLine;
  const handleViewProduct = () => {
    if (canViewProduct) router.push(`/products/${item.itemId}`);
  };
  
  const metaParts = [
    item.customLine && 'Custom estimate',
    item.ticketSku && `SKU ${item.ticketSku}`,
    item.sizeName,
    item.attributes?.karat,
    item.attributes?.metal_color,
  ].filter(Boolean);

  const stockStatus = priced?.documentType === 'invoice' ? 'in_stock'
    : priced?.documentType === 'order' ? 'out_stock'
    : item.hasStock === true ? 'in_stock'
    : item.hasStock === false ? 'out_stock'
    : null;

  const canChooseMakeToOrder = !item.freeGiftPromoCode && !item.customLine && item.fulfillmentItemLineNo == null
    && (item.makeToOrder || item.hasStock === true || priced?.documentType === 'invoice');

  const priceBlock = (
    <>
      <p className="text-[11px] text-muted-foreground tabular-nums">
        ₹{unitPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })} each
      </p>
      <p className="text-base font-semibold tabular-nums text-primary">
        ₹{lineTotal.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
      </p>
      {/* A free-gift line (see cartSlice.js's freeGiftPromoCode) already reads ₹0 each / ₹0
          above — OrnaVerse's own cart shows nothing more than that for one, no "off" annotation. */}
      {priced?.discount > 0 && !item.freeGiftPromoCode && (
        <p className="text-xs font-medium text-status-in-stock">
          −₹{priced.discount.toLocaleString('en-IN', { maximumFractionDigits: 2 })} off
        </p>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-3 border-b border-(--pearl-edge) py-4 last:border-b-0">
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleViewProduct}
          disabled={!canViewProduct}
          aria-label={`View ${item.itemName ?? 'product'}`}
          className="product-well relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default sm:size-24"
        >
          {showImage ? (
            <Image
              src={imageSrc}
              alt={item.itemName ?? 'Product image'}
              fill
              sizes="96px"
              className="object-cover"
              loading="lazy"
              fetchPriority="low"
              onError={() => setImgError(true)}
              loader={isShopifyImageUrl(imageSrc) ? shopifyImageLoader : undefined}
            />
          ) : (
            <Logo variant="icon" color="brown" width={24} height={24} className="opacity-40" />
          )}
        </button>
        
        <div className="flex-1 min-w-0 flex justify-between gap-2">
          <div className="min-w-0 flex flex-col gap-1">
            <button
              type="button"
              onClick={handleViewProduct}
              disabled={!canViewProduct}
              className="text-left text-sm font-semibold leading-snug text-foreground line-clamp-2 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm disabled:cursor-default disabled:hover:text-foreground sm:text-[15px]"
            >
              {item.itemName ?? 'Unknown Product'}
            </button>
            {metaParts.length > 0 && (
              <p className="text-xs text-foreground/70">{metaParts.join(' · ')}</p>
            )}

            {(item.sku || priced?.skus?.length > 0) && (
              <p className="flex flex-wrap gap-x-1.5 text-[11px] leading-snug text-muted-foreground">
                {item.sku && <span className="whitespace-nowrap">{item.sku}</span>}
                {priced?.skus?.length > 0 && (
                  <span>
                    {item.sku && '· '}SKU{priced.skus.length > 1 ? 's' : ''} {priced.skus.join(', ')}
                  </span>
                )}
              </p>
            )}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              {/* The In Stock / Made to Order switch already shows the state when it is offered. */}
              {stockStatus && !(canChooseMakeToOrder && (item.makeToOrder || onToggleMakeToOrder)) && (
                <ProductStockTag status={stockStatus} className="px-2.5 py-0.5 text-[11px]" />
              )}
              {canChooseMakeToOrder ? (
                <MakeToOrderToggle item={item} onChange={onToggleMakeToOrder} />
              ) : null}
            </div>

            <div className="mt-1 flex items-end justify-between gap-3">
              {isDiscoveringQuantity ? (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                  Calculating offer…
                </span>
              ) : readOnly || item.freeGiftPromoCode != null || item.customLine ? (
                // A free gift's quantity is entirely the promo engine's own
                // entitlement, never a customer choice — OrnaVerse's own
                // costing refuses to price this item at all beyond that
                // entitlement (confirmed live: is_gift:true, net_amount 0
                // regardless of quantity), so letting the stepper nudge it up
                // only produced units that could never actually be charged.
                <span className="text-xs text-muted-foreground tabular-nums">
                  {displayQuantity} ×
                </span>
              ) : (
                <CartItemQuantityControl
                  quantity={displayQuantity}
                  onIncrement={() => onUpdateQuantity(item, item.quantity + 1)}
                  onDecrement={() => onUpdateQuantity(item, item.quantity - 1)}
                />
              )}
              {/* Phone: price sits beside the stepper so the details keep the full width. */}
              <div className="text-right sm:hidden">{priceBlock}</div>
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-end">
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(item, displayQuantity)}
                aria-label={`Remove ${item.itemName ?? 'item'} from cart`}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            )}

            <div className="mt-auto hidden text-right sm:block">{priceBlock}</div>
          </div>
        </div>
      </div>
      
      {/* Redesign 2026-12-26: the two panels are opened from a pair of pills at the
          foot of the card (were terracotta link text); the open one turns cocoa. */}
      {((showPriceBreakdown && priced?.breakdown) || (showStockAcrossStores && item.itemId)) && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {showPriceBreakdown && priced?.breakdown && (
              <PanelToggle
                open={breakdownOpen}
                onClick={() => setBreakdownOpen((open) => !open)}
                icon={Coins}
                label="Price Breakdown"
              />
            )}
            {showStockAcrossStores && item.itemId && (
              <PanelToggle
                open={stockPanelOpen}
                onClick={() => setStockPanelOpen((open) => !open)}
                icon={Store}
                label="Stock Across Stores"
              />
            )}
          </div>
          {showPriceBreakdown && priced?.breakdown && breakdownOpen && (
            <PriceBreakdown priced={priced.breakdown} showComponents={showComponentDetails} />
          )}
          {showStockAcrossStores && item.itemId && stockPanelOpen && (
            <CrossStoreStockPanel
              storeStocks={storeStocks}
              isLoading={stockLoading}
              isError={stockError}
              onRetry={refetchStock}
              collapsible={false}
              itemId={item.itemId}
            />
          )}
        </div>
      )}
    </div>
  );
}

function PanelToggle({ open, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={cn(
        'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98]',
        open
          ? 'border-primary/40 bg-[#F6EEEC] text-primary'
          : 'border-(--pearl-edge) bg-white text-foreground/80 hover:border-primary/25 hover:text-primary hover:shadow-[var(--pearl-shadow-hover)]',
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {open ? `Hide ${label}` : label}
      <ChevronDown size={14} aria-hidden="true" className={cn('transition-transform', open && 'rotate-180')} />
    </button>
  );
}
