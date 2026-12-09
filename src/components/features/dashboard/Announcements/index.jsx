'use client';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Megaphone } from 'lucide-react';

import { selectAuthUser } from '@/store/slices/authSlice';
import { useAnnouncements, markAnnouncementSeen } from '@/hooks/dashboard/useAnnouncements';

// Module-level, not per component: the Toaster outlives the dashboard, so a
// toast can still be open after the operator navigates away and back.
//   raised   — toasts already raised in this tab, per user, so a refetch, a
//              revisit or a Strict Mode double-run never stacks a second copy
//   onScreen — toasts currently open: toastId -> { username, withdrawn, recorded }
const raised = new Set();
const onScreen = new Map();
const toastId = (a) => `announcement-${a.id}-${a.revision}`;

/**
 * Admin announcements on the dashboard (written in lucira-pos-admin):
 *   pinned → banner here until the admin turns it off
 *   once   → a toast that stays until closed; closing it records it as seen
 *            for this login, so it doesn't come back.
 * Messages are plain text — rendered as text, never as HTML.
 */
export default function Announcements() {
  const queryClient = useQueryClient();
  const username = useSelector(selectAuthUser)?.username ?? '';
  const { data } = useAnnouncements();
  const pinned = (data ?? []).filter((a) => a.mode === 'pinned');

  useEffect(() => {
    if (!data) return;
    const once = data.filter((a) => a.mode === 'once');
    const current = new Set(once.map(toastId));

    // Close toasts the admin turned off or edited, and any left over from a
    // different login on this terminal — none of these count as "seen".
    for (const [id, state] of onScreen) {
      if (!current.has(id) || state.username !== username) {
        state.withdrawn = true;
        onScreen.delete(id);
        toast.dismiss(id);
      }
    }

    for (const a of once) {
      const id = toastId(a);
      const key = `${username}|${id}`;
      if (raised.has(key)) continue;
      raised.add(key);

      const state = { username, withdrawn: false, recorded: false };
      onScreen.set(id, state);
      const record = () => {
        if (onScreen.get(id) === state) onScreen.delete(id);
        if (state.withdrawn || state.recorded) return;
        state.recorded = true;
        markAnnouncementSeen(a)
          .then(() => queryClient.invalidateQueries({ queryKey: ['announcements'] }))
          .catch((err) => console.warn('[Announcements] could not record as seen', err));
      };

      toast.info('Announcement', {
        id,
        description: <span className="whitespace-pre-wrap break-words">{a.message}</span>,
        duration: Infinity,
        closeButton: true,
        action: { label: 'Got it', onClick: record },
        onDismiss: record,
      });
    }
  }, [data, username, queryClient]);

  if (!pinned.length) return null;

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 px-4 pt-4 md:px-6" aria-label="Announcements">
      {pinned.map((a) => (
        <div
          key={a.id}
          role="status"
          className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 shadow-sm"
        >
          <Megaphone size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p className="min-w-0 flex-1 whitespace-pre-wrap break-words text-sm text-foreground">{a.message}</p>
        </div>
      ))}
    </div>
  );
}
