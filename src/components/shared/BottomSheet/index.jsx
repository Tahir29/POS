'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';
import { useMediaQuery } from '@/hooks/ui/useMediaQuery';
import { useBodyScrollLock } from '@/hooks/ui/useBodyScrollLock';
import { cn } from '@/lib/utils';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';

export default function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  footer,
  footerClassName,
  maxWidth = 'max-w-md',
  alwaysBottom = false,
}) {
  const sheetRef = useRef(null);
  const isDesktop = useMediaQuery('(min-width: 768px)') && !alwaysBottom; // keep in sync with the md: breakpoint below
  const reduceMotion = useReducedMotion();

  useBodyScrollLock(isOpen); // prevents layout shift on open/close — see hook's own header

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && sheetRef.current) sheetRef.current.focus();
  }, [isOpen]);

  const offAxis = isDesktop ? { x: '100%' } : { y: '100%' };
  const panelMotion = reduceMotion
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, ...offAxis },
        animate: { opacity: 1, x: 0, y: 0 },
        exit: { opacity: 0, ...offAxis },
      };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[rgba(42,30,28,0.22)] backdrop-blur-[4px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION.standard }}
          />

          <motion.div
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            // Redesign 2026-12-26: a frosted glass panel. On a tablet/laptop it floats with a small gap from the
            // screen edges; on a phone it's a frosted bottom sheet with a grab handle. Content cards stay solid white.
            className={`
              fixed z-50 flex flex-col outline-none
              glass-strong overflow-hidden

              /* Mobile — bottom sheet (and every width, when alwaysBottom) */
              bottom-0 left-0 right-0
              rounded-t-3xl max-h-[88vh]

              /* Tablet — side sheet, unless alwaysBottom keeps this a bottom sheet */
              ${alwaysBottom ? '' : `
                md:bottom-3 md:top-3 md:left-auto md:right-3
                md:rounded-3xl
                md:max-h-none md:w-[calc(100%-1.5rem)] ${maxWidth}
              `}
            `}
            {...panelMotion}
            transition={{ duration: DURATION.panel, ease: EASE_PREMIUM }}
          >
            {/* Grab handle — phone / bottom-sheet only. */}
            <div className={cn('flex justify-center pt-2.5', !alwaysBottom && 'md:hidden')} aria-hidden="true">
              <span className="h-1 w-10 rounded-full bg-[rgba(90,65,63,0.18)]" />
            </div>
            <div className="flex items-center justify-between gap-3 px-4 pt-2 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5 border-b border-(--pearl-edge) shrink-0">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                {title}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="
                  size-10 shrink-0 flex items-center justify-center
                  rounded-full bg-white/70 text-muted-foreground shadow-(--pearl-shadow)
                  hover:text-foreground hover:bg-white active:scale-95
                  transition-all duration-standard ease-premium
                "
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-5 sm:py-4">
              {children}
            </div>

            {footer && (
              <div className={cn('shrink-0 sm:px-5 sm:py-4 px-3 py-2 border-t border-(--pearl-edge) bg-white/40', footerClassName)}>
                {footer}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  );
}
