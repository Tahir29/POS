import { useRef } from 'react';
import { todayDateString } from '@/lib/dateUtils';
import APP_CONFIG from '@/constants/appConfig';

export const LIVE_REPORT_REFRESH_MS = 10 * 60 * 1000;

/** Ranges that include today keep refreshing while open, so new bills and orders show up; past ranges can't change.
 *  A report can refresh more often (refreshMs) and also when the window regains focus (refetchOnFocus). */
export function liveReportOptions(toDate, { refreshMs = LIVE_REPORT_REFRESH_MS, refetchOnFocus = false } = {}) {
  const isLive = !!toDate && toDate >= todayDateString();
  return isLive
    ? { staleTime: Math.min(60 * 1000, refreshMs), refetchInterval: refreshMs, refetchOnWindowFocus: refetchOnFocus }
    : { staleTime: APP_CONFIG.STALE_TIME.ANALYTICS, refetchOnWindowFocus: false };
}

/** A query's refresh(): the next fetch asks the server for a fresh OrnaVerse read, then refetches.
 *  queryFn: (opts) => fetch with opts ({ fresh }). Returns [queryFn for useQuery, refresh(query)]. */
export function useFreshFetch(queryFn) {
  const fresh = useRef(false);
  const run = () => {
    const opts = { fresh: fresh.current };
    fresh.current = false;
    return queryFn(opts);
  };
  const refresh = (query) => {
    fresh.current = true;
    return query.refetch();
  };
  return [run, refresh];
}

/** First load of a range shows a loader; background refreshes keep the current numbers on screen. */
export const isFirstLoad = (query) => query.isFetching && query.data === undefined;
