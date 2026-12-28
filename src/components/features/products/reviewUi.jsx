'use client';

// Shared bits for the review list and the review popup (redesign 2026-12-28).

import { Star } from 'lucide-react';

/** Up to two letters from the reviewer's name; letters and digits only. */
export function reviewInitials(name) {
  const parts = String(name ?? '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '★';
}

/** Five gold stars at every width (the shared StarRating collapses to one star on phones). */
export function Stars({ rating, size = 14 }) {
  const clamped = Math.min(5, Math.max(0, Number(rating) || 0));
  return (
    <span className="flex items-center gap-0.5" aria-label={`${clamped.toFixed(1)} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => {
        const pct = Math.round(Math.min(1, Math.max(0, clamped - i)) * 100);
        return (
          <span key={i} className="relative inline-flex" aria-hidden="true">
            <Star size={size} className="fill-[#E6DCD7] text-[#E6DCD7]" />
            {pct > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: `${pct}%` }}>
                <Star size={size} className="fill-amber-400 text-amber-400" />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
