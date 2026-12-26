'use client';

import { motion, useReducedMotion } from 'motion/react';
import { EASE_PREMIUM, DURATION } from '@/lib/motion';

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: DURATION.standard, ease: EASE_PREMIUM } },
};

export default function ListItemCard({ onSelect, header, footer, children }) {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect?.();
        }
      }}
      className="app-tile w-full cursor-pointer text-left overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      variants={reduceMotion ? undefined : itemVariants}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
      transition={{ duration: DURATION.micro, ease: EASE_PREMIUM }}
    >
      {header && (
        <>
          <div className="px-4 pt-4 pb-3">
            <p className="text-[15px] font-semibold text-foreground tracking-tight">
              {header}
            </p>
          </div>
          <div className="mx-4 border-t border-(--pearl-edge)" />
        </>
      )}

      <div className="px-4 py-3 space-y-2">
        {children}
      </div>

      {footer && (
        <div className="flex items-center justify-between px-4 pb-4">
          {footer}
        </div>
      )}
    </motion.div>
  );
}
