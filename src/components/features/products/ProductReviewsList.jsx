'use client';

import { useState } from 'react';
import Image from 'next/image';
import { BadgeCheck, MessageSquareQuote, Images } from 'lucide-react';
import { Stars, reviewInitials } from '@/components/features/products/reviewUi';
import { Skeleton } from '@/components/ui/skeleton';
import BottomSheet from '@/components/shared/BottomSheet';
import ReviewImageDialog from '@/components/features/products/ReviewImageDialog';
import { useProductReviews } from '@/hooks/products/useProductReviews';
import { useProductReviewSummary } from '@/hooks/products/useProductReviewSummary';
import { formatDateShort as formatDate } from '@/lib/dateUtils';

const PREVIEW_COUNT = 3;
const MAX_REVIEW_IMAGES = 3; // per review tile; the rest sit behind a "+N" tile
const MAX_GRID_PHOTOS = 8;

function ReviewImageThumb({ src, alt, onClick, size = 'h-14 w-14' }) {
  const [errored, setErrored] = useState(false);
  if (errored) return null;

  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      aria-label={`View ${alt} full size`}
      className={`relative ${size} shrink-0 overflow-hidden rounded-xl bg-[#FBF8F6] shadow-[0_0_0_1px_var(--pearl-edge)] transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <Image
        src={src}
        alt={alt}
        fill
        sizes="72px"
        className="object-cover"
        loading="lazy"
        fetchPriority="low"
        onError={() => setErrored(true)}
      />
    </button>
  );
}

function ReviewImageGridOverflow({ count, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View ${count} more review photos`}
      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#F6EEEC] text-sm font-bold text-primary shadow-[inset_0_0_0_1px_rgba(90,65,63,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      +{count}
    </button>
  );
}

function ReviewCard({ review, onOpen, clamp = false }) {
  const allImages = review.images ?? [];
  const extra = allImages.length - MAX_REVIEW_IMAGES;
  const images = allImages.slice(0, MAX_REVIEW_IMAGES);
  const date = formatDate(review.postedAt);
  const open = (photoIndex = 0) => onOpen(review, photoIndex);

  // The whole tile opens the review popup; photo thumbs open it on that photo.
  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Open ${review.name}'s review`}
      onClick={() => open(0)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(0); }
      }}
      className="app-tile group/review flex cursor-pointer flex-col gap-3 rounded-2xl p-4 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[var(--pearl-shadow-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex items-start gap-3">
        <span className="brand-coin flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
          {reviewInitials(review.name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-foreground">{review.name}</p>
            {review.isVerified && (
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#E2F3E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#145C37]">
                <BadgeCheck size={11} aria-hidden="true" />
                Verified
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <Stars rating={review.rating} size={12} />
            {date && <span className="text-[11px] text-muted-foreground">{date}</span>}
          </div>
        </div>
      </div>
      {review.text && (
        <p className={`text-sm leading-relaxed text-foreground/75 ${clamp ? 'line-clamp-4' : ''}`}>{review.text}</p>
      )}
      {allImages.length > 0 && (
        <div className="mt-auto flex items-center gap-2">
          {images.map((src, i) => (
            <ReviewImageThumb
              key={src}
              src={src}
              alt={`${review.name}'s photo ${i + 1}`}
              onClick={() => open(i)}
            />
          ))}
          {extra > 0 && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); open(MAX_REVIEW_IMAGES); }}
              aria-label={`View ${extra} more photo${extra === 1 ? '' : 's'} from ${review.name}`}
              className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl shadow-[0_0_0_1px_var(--pearl-edge)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={allImages[MAX_REVIEW_IMAGES]} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[2px]" aria-hidden="true" />
              <span className="absolute inset-0 flex items-center justify-center bg-[rgba(40,30,28,0.45)] text-sm font-bold text-white">
                +{extra}
              </span>
            </button>
          )}
          <span className="ml-auto hidden items-center gap-1 text-[11px] font-medium text-muted-foreground sm:flex">
            <Images size={12} aria-hidden="true" />
            {allImages.length}
          </span>
        </div>
      )}
      <span className="text-xs font-semibold text-primary opacity-70 transition-opacity group-hover/review:opacity-100">
        Read review →
      </span>
    </article>
  );
}

function ReviewsSkeleton({ count = PREVIEW_COUNT }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="app-tile flex flex-col gap-2 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-14 w-14 shrink-0 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * @param {{ shopifyProductId: string|number|null }} props
 */
export default function ProductReviewsList({ shopifyProductId }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [openReviewIndex, setOpenReviewIndex] = useState(null);
  const [openPhotoIndex, setOpenPhotoIndex] = useState(0);

  const { average, count, isLoading: summaryLoading } = useProductReviewSummary(shopifyProductId);
  const {
    reviews, isLoading, isFetchingMore, hasMore, loadMore,
  } = useProductReviews(shopifyProductId);

  const openPhoto = (review, photoIndex = 0) => {
    const index = reviews.findIndex((r) => r.id === review.id);
    if (index !== -1) {
      setOpenReviewIndex(index);
      setOpenPhotoIndex(photoIndex);
    }
  };
  if (!shopifyProductId) return null;

  if (summaryLoading) return null;

  if (count === 0) return null;

  const previewReviews = reviews.slice(0, PREVIEW_COUNT);
  const hasMoreThanPreview = count > PREVIEW_COUNT;
  
  const allPhotos = reviews.flatMap((review) =>
    (review.images ?? []).map((src, i) => ({ src, review, idx: i, key: `${review.id}-${i}` }))
  );

  return (
    <section id="product-reviews" className="app-card flex scroll-mt-20 flex-col overflow-hidden rounded-3xl">
      {/* Summary band: the average, five stars and the count; customer photos beside it on wider screens. */}
      <div className="flex flex-col gap-4 bg-[linear-gradient(135deg,#FFFCF6,#F6E9D0)] p-4 shadow-[inset_0_-1px_0_rgba(201,162,107,0.3)] sm:p-5 md:flex-row md:items-center md:gap-6">
        <div className="flex shrink-0 items-center gap-4">
          <span className="app-icon-badge size-10 shrink-0">
            <MessageSquareQuote size={16} aria-hidden="true" />
          </span>
          <div>
            <h2 className="app-section-title">Customer Reviews</h2>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="text-3xl font-semibold leading-none tracking-tight tabular-nums text-foreground">
                {Number(average || 0).toFixed(1)}
              </span>
              <div className="flex flex-col gap-1">
                <Stars rating={average} size={15} />
                <span className="text-[11px] font-medium text-[#6E4A1C]">
                  Based on {count.toLocaleString('en-IN')} review{count === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {!isLoading && allPhotos.length > 0 && (() => {
          const overflow = allPhotos.length - MAX_GRID_PHOTOS;
          const visible = overflow > 0 ? allPhotos.slice(0, MAX_GRID_PHOTOS - 1) : allPhotos;
          return (
            <div className="flex min-w-0 flex-col gap-2 md:ml-auto md:items-end">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-[#6E4A1C]">Customer photos</span>
              <div className="-mx-1 flex max-w-full gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {visible.map(({ src, review, idx, key }) => (
                  <ReviewImageThumb
                    key={key}
                    size="h-16 w-16"
                    src={src}
                    alt={`${review.name}'s photo`}
                    onClick={() => openPhoto(review, idx)}
                  />
                ))}
                {overflow > 0 && (
                  <ReviewImageGridOverflow
                    count={overflow + 1}
                    onClick={() => openPhoto(allPhotos[visible.length].review, allPhotos[visible.length].idx)}
                  />
                )}
              </div>
            </div>
          );
        })()}
      </div>

      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {isLoading ? (
          <ReviewsSkeleton />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {previewReviews.map((review) => (
              <ReviewCard key={review.id} review={review} onOpen={openPhoto} clamp />
            ))}
          </div>
        )}

        {!isLoading && hasMoreThanPreview && (
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="h-11 w-full rounded-full bg-white px-6 text-sm font-semibold text-primary shadow-[0_0_0_1px_var(--pearl-edge),var(--pearl-shadow)] transition-colors hover:bg-[#FBF8F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto sm:self-center"
          >
            View all {count.toLocaleString('en-IN')} reviews
          </button>
        )}
      </div>

      <BottomSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={`Customer Reviews (${count.toLocaleString('en-IN')})`}
      >
        <div className="flex flex-col gap-3">
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} onOpen={openPhoto} />
          ))}
        </div>
        {hasMore && (
          <div className="flex justify-center pt-4">
            <button
              type="button"
              onClick={loadMore}
              disabled={isFetchingMore}
              className="h-11 rounded-full bg-white px-6 text-sm font-semibold text-primary shadow-[0_0_0_1px_var(--pearl-edge),var(--pearl-shadow)] transition-colors hover:bg-[#FBF8F6] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isFetchingMore ? 'Loading…' : 'Load more reviews'}
            </button>
          </div>
        )}
      </BottomSheet>

      <ReviewImageDialog
        isOpen={openReviewIndex != null}
        onClose={() => setOpenReviewIndex(null)}
        reviews={reviews}
        currentIndex={openReviewIndex ?? 0}
        onIndexChange={setOpenReviewIndex}
        initialPhotoIndex={openPhotoIndex}
      />
    </section>
  );
}
