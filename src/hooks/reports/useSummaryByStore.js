import { useQuery } from '@tanstack/react-query';
import { getSummaryByStore } from '@/services/reportsService';
import { QUERY_KEYS } from '@/constants/queryKeys';
import { liveReportOptions, isFirstLoad, useFreshFetch } from '@/hooks/reports/liveReportOptions';

export function useSummaryByStore({ companyIds, fromDate, toDate, enabled = true }) {
  const params = { companyIds, fromDate, toDate };
  const [queryFn, refresh] = useFreshFetch((opts) => getSummaryByStore(params, opts));
  const query = useQuery({
    queryKey: QUERY_KEYS.REPORTS.SUMMARY_BY_STORE(params),
    queryFn,
    enabled:  enabled && (companyIds?.length ?? 0) > 1 && !!fromDate && !!toDate,
    ...liveReportOptions(toDate, { refetchOnFocus: true }),
  });

  return {
    rows:      query.data ?? [],
    isLoading: isFirstLoad(query),
    isError:   query.isError,
    refetch:   query.refetch,
    refresh:   () => (query.isEnabled ? refresh(query) : undefined),
  };
}
