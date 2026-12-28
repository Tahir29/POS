'use client';

import { useState, useEffect, memo }  from 'react';
import Image               from 'next/image';
import { useRouter }       from 'next/navigation';
import { useSelector }     from 'react-redux';
import { motion, useReducedMotion } from 'motion/react';
import { PlayingCardsFan } from 'lucide-react';
import { resolveImageSrc } from '@/lib/resolveImageSrc';
import { resolveMetalColorName } from '@/lib/metalColor';
import { selectActiveStoreCode, selectActiveStoreId } from '@/store/slices/storeSlice';
import APP_CONFIG          from '@/constants/appConfig';
import Logo                from '@/components/shared/Logo';
import StarRating          from '@/components/shared/StarRating';
import { useStyleExternalProductId } from '@/hooks/products/useStyleExternalProductId';
import { useCatalogNameMaps } from '@/hooks/catalog/useCatalogNameMaps';
import { useProductReviewSummary }   from '@/hooks/products/useProductReviewSummary';
import { useSimilarProducts } from '@/hooks/products/useSimilarProducts';
import WishlistButton       from '@/components/features/products/WishlistButton';
import SimilarProductsSheet from '@/components/features/catalog/SimilarProductsSheet';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';
import { formatAmountOrNull as formatINR } from '@/lib/priceUtils';
import tracker from '@/lib/analytics/tracker';
import EVENTS, { WEBENGAGE_EVENTS } from '@/lib/analytics/events';
import { buildProductImpressionData, buildProductClickData } from '@/lib/analytics/webengageEvents';
import ReservedForNote from '@/components/features/reserves/ReservedForNote';
import { buildProductAttributes } from '@/lib/analytics/productAttributes';

// Swatch colors are a presentational mapping only — metal_id itself is real data.
const METAL_ID_TO_NAME = Object.fromEntries(
  Object.entries(APP_CONFIG.METAL_TYPES).map(([name, id]) => [
    id,
    name.charAt(0) + name.slice(1).toLowerCase(),
  ])
);

function getMetalLabel(metal_id) {
  return metal_id ? METAL_ID_TO_NAME[metal_id] ?? null : null;
}

function formatWeight(grams) {
  if (!grams && grams !== 0) return null;
  const n = Number(grams);
  if (isNaN(n) || n === 0) return null;
  return `${n.toFixed(3)} g`;
}

function NoImagePlaceholder() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5">
      <Logo
        variant="icon"
        color="brown"
        width={32}
        height={32}
        className="opacity-25"
      />
      <span className="text-[10px] text-muted-foreground/60 tracking-wide">No image</span>
    </div>
  );
}

// Redesign 2026-12-26 (Pearl): a tinted pill on the photo; the tint carries the state.
const STOCK_TONE = {
  in:    { label: 'In Stock',      text: 'text-[#0F5C35] bg-[#E3F4EA]! border-[#B9E0C8]!' },
  other: { label: 'Other Store',   text: 'text-[#6E4A1C] bg-[#FBF0DC]! border-[#EBD3A8]!' },
  mto:   { label: 'Made to Order', text: 'text-[#82322D] bg-[#FBE8E6]! border-[#EFC4BF]!' },
};

function StockBadge({ inStock, storeCodes, otherStoreCodes }) {
  const atOtherStore = !inStock && otherStoreCodes?.length > 0;
  const [firstCode, ...restCodes] = (atOtherStore ? otherStoreCodes : storeCodes) ?? [];
  const tone = STOCK_TONE[inStock ? 'in' : atOtherStore ? 'other' : 'mto'];
  return (
    <span className={`stock-pill whitespace-nowrap max-sm:gap-1 max-sm:px-2 max-sm:text-[10px] ${tone.text}`}>
      {tone.label}
      {(inStock || atOtherStore) && firstCode && (
        <>
          <span className="font-bold opacity-80">· {firstCode}</span>
          {restCodes.length > 0 && (
            <span className="hidden rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] font-bold leading-none sm:inline">
              +{restCodes.length}
            </span>
          )}
        </>
      )}
    </span>
  );
}

/**
 * @param {{
 *   product: object,
 *   showStockBadge?: boolean,
 *   storeCode?: string,
 *   realStock?: { hasStock: boolean, storeCodes: string[] } | null,
 *   showSimilarIcon?: boolean,
 *   similarProductsSurface?: 'sheet' | 'pdp_carousel' | 'pdp_complete_the_look' | null,
 *   priorityImage?: boolean,
 * }} props
 */
function ProductCard({
  product,
  showStockBadge = false,
  storeCode: storeCodeOverride,
  realStock = null,
  showSimilarIcon = true,
  similarProductsSurface = null,
  priorityImage = false,
  listIndex = null,
}) {
  const router = useRouter();
  const [imgError, setImgError] = useState(false);
  const [isSimilarOpen, setIsSimilarOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const activeStoreCode = useSelector(selectActiveStoreCode);
  const activeStoreId = useSelector(selectActiveStoreId);
  const storeCode = storeCodeOverride ?? activeStoreCode;

  const {
    item_id,
    item_code,
    item_name,
    has_stock,
    weight,
    net_weight,
    metal_id,
    karat_code,
    metal_color_code,
    metal_color_name,
    image,
    image_url,
    image_1,
    price,
    is_pricing: isPricing = false,
    style_id,
    item_size_name,
  } = product;

  const { externalProductId, isLoading: externalIdLoading } = useStyleExternalProductId(style_id ?? null);
  const catalogNames = useCatalogNameMaps();
  const { average: ratingAverage, count: ratingCount } = useProductReviewSummary(externalProductId);
  const { items: similarItems, isLoading: similarLoading } = useSimilarProducts(
    showSimilarIcon ? product : null,
    activeStoreId,
    { enabled: showSimilarIcon && isSimilarOpen }
  );
  const canShowSimilarIcon = showSimilarIcon && !!item_id;

  const liveCodes    = realStock?.storeCodes ?? null;
  const inStock      = liveCodes && storeCode ? liveCodes.includes(storeCode) : realStock ? realStock.hasStock : has_stock === true;
  const otherStoreCodes = liveCodes
    ? liveCodes.filter((code) => code !== storeCode)
    : (product.other_store_codes ?? []);
  const badgeStoreCodes = storeCode ? [storeCode, ...otherStoreCodes] : (liveCodes ?? []);
  const metalLabel   = getMetalLabel(metal_id);
  const weightLabel  = formatWeight(net_weight ?? weight ?? null);
  const karatLabel   = karat_code && karat_code !== 'NA' ? karat_code : null;
  const metalColorName = resolveMetalColorName({ metal_color_code, metal_color_name });
  const metalKaratLabel = metalLabel === 'Gold' && karatLabel
    ? `${karatLabel} Karat ${metalColorName ?? 'Gold'}`
    : [metalLabel, karatLabel].filter(Boolean).join(' ') || null;

  const sizeLabel = item_size_name && item_size_name !== 'NA' ? `Size ${item_size_name}` : null;

  const infoLine = [metalKaratLabel, weightLabel, sizeLabel].filter(Boolean).join(' · ') || null;

  const rawSrc  = image ?? image_url ?? image_1 ?? null;
  const imageSrc = !imgError ? resolveImageSrc(rawSrc) : null;
  const cardPricedItem = price != null ? { sub_total: price, net_amount: price } : null;
  const publicImage = /^https?:\/\//.test(imageSrc ?? '') ? imageSrc : null;

  useEffect(() => {
    if (!item_id || externalIdLoading || !catalogNames.isReady) return;
    const send = () => tracker.trackWebEngage(
      WEBENGAGE_EVENTS.PRODUCT_IMPRESSION,
      buildProductImpressionData(product, { externalProductId, image: publicImage, names: catalogNames, index: listIndex }),
      { onceKey: item_id },
    );
    if (!isPricing) {
      send();
      return;
    }
    const timer = setTimeout(send, 5000);
    return () => clearTimeout(timer);
  }, [item_id, isPricing, externalIdLoading, product, externalProductId, publicImage, catalogNames, listIndex]);

  function handleTap() {
    if (!item_id) return;
    tracker.trackWebEngage(
      WEBENGAGE_EVENTS.PRODUCT_CLICK,
      buildProductClickData(product, { externalProductId, image: publicImage, names: catalogNames, index: listIndex }),
    );
    if (similarProductsSurface) {
      tracker.track(EVENTS.SIMILAR_PRODUCT_CLICKED, {
        surface: similarProductsSurface,
        ...buildProductAttributes({ product, pricedItem: cardPricedItem }),
      });
    }
    router.push(`/products/${item_id}`);
  }
  
  return (
    <>
    <motion.div
      role="button"
      tabIndex={0}
      onClick={handleTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTap();
        }
      }}
      className={[
        // Redesign 2026-12-26 (Pearl): app tile — photo on a pearl stage inset in the card, details below.
        'group product-card relative flex h-full w-full flex-col overflow-hidden p-2 text-left',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        !inStock && 'opacity-70',
      ].filter(Boolean).join(' ')}
      aria-label={`View ${item_name ?? item_code ?? 'product'}`}
      whileHover={reduceMotion ? undefined : { y: -3 }}
      whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      transition={{ duration: DURATION.micro, ease: EASE_PREMIUM }}
    >
      <div className="product-well relative aspect-square w-full overflow-hidden">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={item_name ?? 'Product image'}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover mix-blend-multiply transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            onError={() => setImgError(true)}
            {...(priorityImage
              ? { priority: true, fetchPriority: 'high' }
              : { loading: 'lazy', fetchPriority: 'low' })}
          />
        ) : (
          <NoImagePlaceholder />
        )}

        {showStockBadge && (
          <div className="absolute left-2 top-2 z-10 max-w-[calc(100%-3.25rem)] overflow-hidden rounded-full">
            <StockBadge inStock={inStock} storeCodes={badgeStoreCodes} otherStoreCodes={otherStoreCodes} />
          </div>
        )}

        <WishlistButton
          product={product}
          reduceMotion={reduceMotion}
          className="float-btn absolute right-2 top-2 z-10 size-7 before:absolute before:-inset-2 before:content-[''] sm:size-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
        
        {ratingCount > 0 && (
          <div className="stock-pill absolute bottom-2 left-2 z-10 origin-bottom-left scale-90 px-2 py-0.5 text-foreground">
            <StarRating rating={ratingAverage} count={ratingCount} compact />
          </div>
        )}
        {canShowSimilarIcon && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              tracker.track(EVENTS.SIMILAR_PRODUCTS_VIEWED, {
                surface: 'sheet',
                item_count: similarItems.length,
                ...buildProductAttributes({ product, pricedItem: cardPricedItem }),
              });
              setIsSimilarOpen(true);
            }}
            aria-label="View similar products"
            title="View similar products"
            className="float-btn absolute bottom-2 right-2 z-10 size-7 text-muted-foreground before:absolute before:-inset-2 before:content-[''] hover:text-primary sm:size-8"
          >
            <PlayingCardsFan size={15} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 px-1.5 pb-1 pt-3 sm:px-2">
        <p className="line-clamp-2 min-h-9 text-xs font-semibold leading-snug text-foreground sm:min-h-10 sm:text-sm">
          {item_name && item_name !== item_code ? item_name : ''}
        </p>
        <span className="hidden min-h-4 text-xs leading-snug text-muted-foreground sm:block">
          {infoLine ?? ' '}
        </span>

        <div className="mt-auto flex flex-col gap-1 pt-2">
          {price != null ? (
            <p className="flex flex-wrap items-baseline gap-x-1 text-sm font-semibold tracking-tight text-primary sm:text-base md:text-[17px]">
              {formatINR(price)}
              <span className="text-[9px] font-medium text-muted-foreground sm:text-[10px]">
                excl. GST
              </span>
            </p>
          ) : (
            <p className="text-xs font-medium text-muted-foreground sm:text-sm">
              {isPricing ? (
                <span className="inline-block h-4 w-24 animate-pulse rounded-full bg-(--pearl-press) align-middle"><span className="sr-only">Pricing…</span></span>
              ) : 'Price unavailable'}
            </p>
          )}
          {item_code && (
            <span className="truncate text-[10px] tracking-wide text-muted-foreground/80 sm:text-[11px]">{item_code}</span>
          )}
          <ReservedForNote itemId={item_id} itemCode={item_code} compact />
        </div>
      </div>
    </motion.div>

    {canShowSimilarIcon && (
      <SimilarProductsSheet
        isOpen={isSimilarOpen}
        onClose={() => setIsSimilarOpen(false)}
        items={similarItems}
        isLoading={similarLoading}
      />
    )}
    </>
  );
}
export default memo(ProductCard);
