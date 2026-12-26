'use client';

import { Suspense, useState } from 'react';
import { useSelector } from 'react-redux';
import { BellRing, UsersRound, X } from 'lucide-react';
import { useAuth } from '@/hooks/auth/useAuth';
import { useHasMounted } from '@/hooks/ui/useHasMounted';
import { RevenueIcon, OrdersIcon } from '@/components/features/dashboard/KPICard/icons';

import KPICard              from '@/components/features/dashboard/KPICard';
import RecentOrdersList     from '@/components/features/dashboard/RecentOrdersList';
import QuickActionGrid      from '@/components/features/dashboard/QuickActions';
import TodaysActivityStrip  from '@/components/features/dashboard/TodaysActivityStrip';
import MetalRatesTicker     from '@/components/features/dashboard/MetalRatesTicker';
import UpcomingEventsCard   from '@/components/features/dashboard/UpcomingEventsCard';
import SchemeRemindersCard  from '@/components/features/dashboard/SchemeRemindersCard';
import LapsedBuyersCard     from '@/components/features/dashboard/LapsedBuyersCard';
import NonBuyersCard        from '@/components/features/dashboard/NonBuyersCard';
import VocTodayCard         from '@/components/features/dashboard/VocTodayCard';
import Announcements        from '@/components/features/dashboard/Announcements';
import StoreTargetsCard     from '@/components/features/dashboard/StoreTargetsCard';
import HqFollowUpsCard      from '@/components/features/dashboard/HqFollowUpsCard';
import InlineLoader         from '@/components/shared/InlineLoader';
import ErrorState           from '@/components/shared/ErrorState';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { selectActiveStoreId } from '@/store/slices/storeSlice';
import { useSalesPersonOptions } from '@/hooks/schemes/useSalesPersonOptions';

import { useDashboardSummary } from '@/hooks/dashboard/useDashboardSummary';
import { useUpcomingEvents }   from '@/hooks/dashboard/useUpcomingEvents';
import { useSchemeReminders }  from '@/hooks/dashboard/useSchemeReminders';

const ALL_JC = 'all';

function JcFilter({ storeId, value, onChange, documentJcs }) {
  const { salesPersons, isLoading } = useSalesPersonOptions(storeId);
  const options = new Map(documentJcs);
  for (const p of salesPersons) options.set(p.employee_id, p.employee_name);
  const sorted = [...options].sort((a, b) => String(a[1]).localeCompare(String(b[1])));
  // Redesign 2026-12-26: a compact frosted pill in the greeting row instead of a full-size form dropdown; with a
  // consultant picked it turns champagne and gets a one-tap ✕ back to everyone.
  const picked = value != null;
  return (
    <div className="flex items-center gap-1.5">
      <Select value={picked ? String(value) : ALL_JC} onValueChange={(v) => onChange(v === ALL_JC ? null : Number(v))}>
        <SelectTrigger
          className={picked
            ? 'h-10 w-auto max-w-[17rem] gap-2 rounded-full border-[rgba(201,162,107,0.45)] bg-[linear-gradient(135deg,#FBF1DC,#F2E0BD)] px-3.5 text-[#6B4A1E] shadow-[0_6px_16px_-10px_rgba(138,100,48,0.6)]'
            : 'h-10 w-auto max-w-[17rem] gap-2 rounded-full border-white/90 bg-white/75 px-3.5 shadow-(--pearl-shadow) backdrop-blur-md hover:bg-white'}
          aria-label="Filter by jewelry consultant"
        >
          <UsersRound size={15} aria-hidden="true" className="shrink-0 opacity-70" />
          <span className="text-xs text-muted-foreground">Viewing</span>
          <SelectValue placeholder={isLoading ? 'Loading…' : 'All consultants'} />
        </SelectTrigger>
      <SelectContent className="max-h-64 overflow-y-auto">
          <SelectItem value={ALL_JC}>All consultants</SelectItem>
          {sorted.map(([id, name]) => (
            <SelectItem key={id} value={String(id)}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {picked && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Show all consultants"
          className="flex size-10 items-center justify-center rounded-full bg-white/75 text-muted-foreground shadow-(--pearl-shadow) backdrop-blur-md hover:bg-white hover:text-foreground active:scale-95"
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** "Good afternoon, <name>" + today's date — the dashboard's app-style home header (redesign 2026-12-26). */
function DashboardGreeting() {
  const { user } = useAuth();
  const mounted = useHasMounted();
  // Time of day is the device's, so it is worked out only after mount (the server render may be in another timezone).
  const hour = mounted ? new Date().getHours() : null;
  const greeting = hour == null ? 'Welcome back' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const date = mounted ? new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }) : '\u00A0';
  const name = user?.username ? user.username.charAt(0).toUpperCase() + user.username.slice(1) : null;
  return (
    <div className="min-w-0">
      <h2 className="truncate text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
        {greeting}{name ? `, ${name}` : ''}
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">{date}</p>
    </div>
  );
}

function DashboardScreen() {
  const activeStoreId = useSelector(selectActiveStoreId);
  const [jcSelection, setJcSelection] = useState({ storeId: null, jcId: null });
  const jcId = jcSelection.storeId === activeStoreId ? jcSelection.jcId : null;
  const setJcId = (id) => setJcSelection({ storeId: activeStoreId, jcId: id });

  const {
    isLoading,
    isError,
    refetch,
    todayRevenue,
    revenueTrendPct,
    todayOrderCount,
    ordersTrendDelta,
    revenueSparkline,
    recentMTO,
    recentInvoices,
    recentReturns,
    recentUrd,
    activityToday,
    jcOptions,
  } = useDashboardSummary({ jcId });

  const { birthdays, anniversaries, isLoading: eventsLoading } = useUpcomingEvents();
  const { due: schemesDue, overdue: schemesOverdue, maturing: schemesMaturing, isLoading: schemesLoading, jcOptions: schemeJcs } = useSchemeReminders({ jcId });

  if (isError && !isLoading) {
    return (
      <>
        <MetalRatesTicker />
        <div className="max-w-[1600px] mx-auto w-full px-4 py-4 md:px-6">
          {/* Admin announcements show even when the dashboard data fails. */}
          <Announcements className="mb-6" />
          <ErrorState
            title="Couldn't load today's activity."
            description="Today's revenue, orders, and activity counts couldn't be fetched. Quick actions below still work normally."
            onRetry={refetch}
          />
          {/* Targets come from the POS's own database, so they still show when OrnaVerse fails. */}
          <div className="mt-6">
            <StoreTargetsCard />
          </div>
          <div className="mt-6">
            <QuickActionGrid />
          </div>
        </div>
      </>
    );
  }

  const revenueTrend = revenueTrendPct == null
    ? undefined
    : {
        type: revenueTrendPct >= 0 ? 'up' : 'down',
        text: `${revenueTrendPct >= 0 ? '+' : ''}${revenueTrendPct.toFixed(1)}% vs yesterday`,
      };

  const ordersTrend = {
    type: ordersTrendDelta > 0 ? 'up' : ordersTrendDelta < 0 ? 'down' : 'neutral',
    text: ordersTrendDelta === 0
      ? 'Same as yesterday'
      : `${ordersTrendDelta > 0 ? '+' : ''}${ordersTrendDelta} from yesterday`,
  };

  return (
    <>
      <MetalRatesTicker />

      <div className="flex flex-col gap-6 max-w-[1600px] mx-auto w-full px-4 py-4 md:px-6">

        {/* Top row (redesign 2026-12-26): greeting on the left, the consultant filter pill on the right; head-office
            announcements full width underneath (hidden when there are none). */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <DashboardGreeting />
            {/* No explanatory note under the filter (removed 2026-12-26 at the user's request: it raised questions).
                With a consultant picked, returns/exchanges/URD — not tracked per consultant — simply aren't shown. */}
            <JcFilter storeId={activeStoreId} value={jcId} onChange={setJcId} documentJcs={[...schemeJcs, ...jcOptions]} />
          </div>
          <Announcements className="min-w-0" />
        </div>

        {/* ── ROW 1: KPI cards ───────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <KPICard
            label="Today's Revenue"
            value={`₹${todayRevenue.toLocaleString('en-IN')}`}
            trend={revenueTrend}
            sparkline={revenueSparkline}
            icon={RevenueIcon}
            isLoading={isLoading}
            accent
          />
          <KPICard
            label="Orders Today"
            value={String(todayOrderCount)}
            trend={ordersTrend}
            icon={OrdersIcon}
            isLoading={isLoading}
          />
        </div>

        {/* Store targets from head office (hidden when none are set). Store-level even when a JC is picked. */}
        <StoreTargetsCard />

        {/* ── ROW 2: Recent orders + Quick actions ──────────────────── */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <RecentOrdersList
              mtoOrders={recentMTO}
              invoices={recentInvoices}
              returns={recentReturns}
              urdPurchases={recentUrd}
              isLoading={isLoading}
              salesOnly={jcId != null}
            />
          </div>
          <div className="lg:col-span-1">
            <QuickActionGrid />
          </div>
        </div>

        {/* ── ROW 3: Reminders ───────────────────────────────────── */}
        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <span className="app-icon-badge size-8" aria-hidden="true"><BellRing size={15} /></span>
            <h2 className="app-section-title">
              Today&rsquo;s Reminders
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <UpcomingEventsCard birthdays={birthdays} anniversaries={anniversaries} isLoading={eventsLoading} />
            <SchemeRemindersCard due={schemesDue} overdue={schemesOverdue} maturing={schemesMaturing} isLoading={schemesLoading} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <HqFollowUpsCard />
          <VocTodayCard jcId={jcId} />
          <LapsedBuyersCard />
          <NonBuyersCard />
        </div>

        {/* ── ROW 4: Today's activity ────────────────────────────── */}
        {jcId == null && (
        <TodaysActivityStrip
          returns={activityToday.returns}
          exchanges={activityToday.exchanges}
          buybacks={activityToday.buybacks}
          urdPurchases={activityToday.urdPurchases}
          isLoading={isLoading}
        />
        )}

      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<InlineLoader className="py-16" label="Loading dashboard…" />}>
      <DashboardScreen />
    </Suspense>
  );
}
