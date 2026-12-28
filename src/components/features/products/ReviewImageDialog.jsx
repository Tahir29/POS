'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, BadgeCheck } from 'lucide-react';
import { Stars, reviewInitials } from '@/components/features/products/reviewUi';
import { useBodyScrollLock } from '@/hooks/ui/useBodyScrollLock';
import { formatDateShort as formatDate } from '@/lib/dateUtils';

function Avatar({ name }) {
  return (
    <div className="brand-coin flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
      {reviewInitials(name)}
    </div>
  );
}

// Glass controls on the photo and over the backdrop.
const GLASS_BTN = 'flex items-center justify-center rounded-full border border-white/60 bg-white/55 text-foreground shadow-[0_8px_20px_-10px_rgba(40,30,28,0.5)] backdrop-blur-md transition-colors hover:bg-white/80';

/**
 * @param {{
 *   isOpen: boolean,
 *   onClose: () => void,
 *   reviews: { id: string, name: string, rating: number, text: string, isVerified: boolean, postedAt: string|null, images: string[] }[],
 *   currentIndex: number,
 *   onIndexChange: (index: number) => void,
 *   initialPhotoIndex?: number,
 * }} props
 */
export default function ReviewImageDialog({
  isOpen, onClose, reviews = [], currentIndex, onIndexChange, initialPhotoIndex = 0,
}) {
  useBodyScrollLock(isOpen);
  const [photoIndex, setPhotoIndex] = useState(initialPhotoIndex);
  const goPrev = () => { setPhotoIndex(0); onIndexChange((i) => (i === 0 ? reviews.length - 1 : i - 1)); };
  const goNext = () => { setPhotoIndex(0); onIndexChange((i) => (i === reviews.length - 1 ? 0 : i + 1)); };

  const review = reviews[currentIndex];
  const images = review?.images ?? [];

  // Jump to whichever photo was actually clicked, only when the dialog
  // transitions from closed to open — goPrev/goNext handle resetting to 0
  // themselves when switching reviews while already open. Adjusting state
  // during render (React's own sanctioned pattern for "reset on prop
  // change") instead of an effect, so this can't cascade an extra render.
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setPhotoIndex(initialPhotoIndex);
  }

  const goPrevPhoto = () => setPhotoIndex((i) => (i === 0 ? images.length - 1 : i - 1));
  const goNextPhoto = () => setPhotoIndex((i) => (i === images.length - 1 ? 0 : i + 1));

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') {
        if (images.length > 1) goPrevPhoto();
        else if (reviews.length > 1) goPrev();
      }
      if (e.key === 'ArrowRight') {
        if (images.length > 1) goNextPhoto();
        else if (reviews.length > 1) goNext();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, onClose, reviews.length, currentIndex, images.length, photoIndex]);

  if (!isOpen || typeof document === 'undefined') return null;
  if (!review) return null;

  const photo = images[photoIndex] ?? null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${review.name}'s review`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgba(40,30,28,0.32)] p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      {reviews.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            aria-label="Previous review"
            className={`${GLASS_BTN} fixed left-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 md:flex lg:left-6`}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            aria-label="Next review"
            className={`${GLASS_BTN} fixed right-3 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 md:flex lg:right-6`}
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className={[
          'glass-strong relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-3xl md:flex-row',
          photo ? 'max-w-4xl' : 'max-w-lg',
        ].join(' ')}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`${GLASS_BTN} absolute right-3 top-3 z-20 h-9 w-9`}
        >
          <X size={18} />
        </button>

        {photo && (
          <div className="flex w-full shrink-0 flex-col gap-2 bg-[linear-gradient(160deg,rgba(255,252,246,0.7),rgba(246,233,208,0.55))] p-3 md:w-1/2 lg:w-3/5">
            <div className="relative h-64 overflow-hidden rounded-2xl bg-white/60 sm:h-80 md:h-[26rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo}
                alt={`${review.name}'s photo ${photoIndex + 1}`}
                className="h-full w-full object-contain"
              />
              {images.length > 1 && (
                <>
                  <span className="absolute left-3 top-3 rounded-full border border-white/60 bg-white/60 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-foreground backdrop-blur-md">
                    {photoIndex + 1} / {images.length}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); goPrevPhoto(); }}
                    aria-label="Previous photo"
                    className={`${GLASS_BTN} absolute left-2 top-1/2 h-9 w-9 -translate-y-1/2`}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); goNextPhoto(); }}
                    aria-label="Next photo"
                    className={`${GLASS_BTN} absolute right-2 top-1/2 h-9 w-9 -translate-y-1/2`}
                  >
                    <ChevronRight size={18} />
                  </button>
                </>
              )}
            </div>

            {/* Every photo of this review, so many photos stay easy to move through. */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto px-0.5 pb-0.5 [scrollbar-width:none]">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setPhotoIndex(i); }}
                    aria-label={`Go to photo ${i + 1}`}
                    aria-current={i === photoIndex}
                    className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl transition-[box-shadow,opacity] ${
                      i === photoIndex
                        ? 'shadow-[0_0_0_2px_var(--color-primary,#5A413F)]'
                        : 'opacity-70 shadow-[0_0_0_1px_var(--pearl-edge)] hover:opacity-100'
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto p-5 sm:p-7">
          <div className="flex items-center gap-3 pr-10">
            <Avatar name={review.name} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-foreground">{review.name}</p>
              {review.isVerified && (
                <span className="mt-0.5 flex w-fit items-center gap-1 rounded-full bg-[#E2F3E8] px-2 py-0.5 text-[11px] font-semibold text-[#145C37]">
                  <BadgeCheck size={12} aria-hidden="true" />
                  Verified Customer
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Stars rating={review.rating} size={16} />
            {formatDate(review.postedAt) && (
              <span className="shrink-0 text-xs font-medium text-muted-foreground">
                {formatDate(review.postedAt)}
              </span>
            )}
          </div>

          {review.text ? (
            <p className="rounded-2xl bg-white/60 p-4 leading-relaxed text-foreground/80 shadow-[inset_0_0_0_1px_var(--pearl-edge)]">
              &ldquo;{review.text}&rdquo;
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">No written review — rating only.</p>
          )}

          {reviews.length > 1 && (
            <div className="mt-auto flex items-center justify-between gap-2 pt-2 md:justify-center">
              <button
                type="button"
                onClick={goPrev}
                className="flex h-10 items-center gap-1 rounded-full bg-white/70 px-3 text-sm font-medium text-foreground shadow-[0_0_0_1px_var(--pearl-edge)] hover:bg-white md:hidden"
              >
                <ChevronLeft size={16} aria-hidden="true" /> Previous
              </button>
              <span className="text-xs font-medium tabular-nums text-muted-foreground">
                Review {currentIndex + 1} of {reviews.length}
              </span>
              <button
                type="button"
                onClick={goNext}
                className="flex h-10 items-center gap-1 rounded-full bg-white/70 px-3 text-sm font-medium text-foreground shadow-[0_0_0_1px_var(--pearl-edge)] hover:bg-white md:hidden"
              >
                Next <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
