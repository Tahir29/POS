import { useQuery } from '@tanstack/react-query';
import { getSummaryBillCounts } from '@/services/reportsService';
import { QUERY_KEYS } from '@/constants/queryKeys';
import { liveReportOptions, isFirstLoad, useFreshFetch } from '@/hooks/reports/liveReportOptions';

export function useSummaryBillCounts({ companyIds, fromDate, toDate, enabled = true }) {
  const params = { companyIds, fromDate, toDate };
  const [queryFn, refresh] = useFreshFetch((opts) => getSummaryBillCounts(params, opts));
  const query = useQuery({
    queryKey: QUERY_KEYS.REPORTS.SUMMARY_BILLS(params),
    queryFn,
    enabled:  enabled && !!companyIds?.length && !!fromDate && !!toDate,
    ...liveReportOptions(toDate, { refetchOnFocus: true }),
    retry: false,
  });

  return {
    data:      query.data ?? null,
    isLoading: isFirstLoad(query),
    isError:   query.isError,
    refresh:   () => refresh(query),
  };
}
