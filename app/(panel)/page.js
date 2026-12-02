'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import {
  LayoutDashboard,
  Tag,
  Gavel,
  TrendingUp,
  Wallet,
  Receipt,
  AlertTriangle,
} from 'lucide-react';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const [stats, setStats] = useState(null);
  const [recentPayments, setRecentPayments] = useState([]);
  const [recentBids, setRecentBids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    let cancelled = false;
    Promise.all([
      api.get('/admin/stats'),
      api.get('/payments/admin').catch(() => ({ data: { payments: [], summary: {} } })),
      api.get('/admin/bids').catch(() => ({ data: { bids: [], summary: {} } })),
    ])
      .then(([statsRes, paymentsRes, bidsRes]) => {
        if (cancelled) return;
        setStats(statsRes.data);
        setRecentPayments((paymentsRes.data?.payments || []).slice(0, 5));
        setRecentBids((bidsRes.data?.bids || []).slice(0, 5));
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load dashboard data');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setError('');
    setReloadKey((k) => k + 1);
  };

  if (!user || user.role !== 'admin') return null;

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <Skeleton label="Loading dashboard..." lines={3} />
      </div>
    );
  }

  const s = stats || {};
  const payments = s.payments || {};
  const listings = s.listings || {};
  const trends = s.trends || {};

  // 14-day labels
  const dayLabels = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    return d.toLocaleDateString('en-PK', { timeZone: 'Asia/Karachi', month: 'short', day: 'numeric' });
  });

  const bidsPerDayMap = new Map((trends.bidsPerDay || []).map((b) => [b.date, b.count]));
  const commissionPerDayMap = new Map((trends.commissionPerDay || []).map((c) => [c.date, c.amount]));

  const maxBid = Math.max(1, ...Array.from(bidsPerDayMap.values()));
  const maxCommission = Math.max(1, ...Array.from(commissionPerDayMap.values()));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-black text-[#002f34] tracking-tight">Dashboard</h1>
        <p className="text-sm font-medium text-gray-500">Overview of the OLX Auction platform</p>
      </div>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Pending" value={listings.pending || 0} icon={Tag} href="/listings" hint="Awaiting inspection" />
        <StatCard label="Approved" value={listings.approved || 0} icon={LayoutDashboard} href="/listings" hint="Live auctions" />
        <StatCard label="Sold" value={listings.sold || 0} icon={Wallet} href="/winners" hint="Completed sales" />
        {listings.unsold !== undefined && (
          <StatCard label="Unsold" value={listings.unsold || 0} icon={Gavel} href="/winners" hint="Ended, no winner" />
        )}
        <StatCard label="Awaiting Assignment" value={s.unassignedCount || 0} icon={AlertTriangle} href="/listings" hint="Need inspector" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total Bids" value={(s.bids?.total || 0).toLocaleString('en-PK')} icon={Gavel} href="/bids" hint="All time" />
        <StatCard label="Total Paid" value={formatCurrency(payments.totalPaid)} icon={Receipt} href="/payments" hint={`${payments.completedCount || 0} transactions`} />
        <StatCard label="Commission Earned" value={formatCurrency(payments.totalCommission)} icon={TrendingUp} href="/payments" hint="Platform revenue" />
        <StatCard label="Seller Payouts" value={formatCurrency(payments.totalSellerPayout)} icon={Wallet} href="/payments" hint="To sellers" />
        {payments.mismatchCount !== undefined && payments.mismatchCount > 0 && (
          <StatCard label="Mismatches" value={payments.mismatchCount} icon={AlertTriangle} href="/payments" hint="Commission + payout ≠ amount" />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Bids per day chart - min width keeps all 14 daily labels readable on narrow screens */}
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-xs no-scrollbar sm:p-4">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#002f34]">
            <Gavel className="h-4 w-4" />
            Bids per day (last 14 days)
          </h3>
          <div className="flex h-44 min-w-[560px] items-end gap-1.5 sm:gap-2">
            {dayLabels.map((label, i) => {
              const d = new Date();
              d.setDate(d.getDate() - (13 - i));
              const key = d.toISOString().slice(0, 10);
              const countVal = bidsPerDayMap.get(key) || 0;
              const height = (countVal / maxBid) * 100;
              return (
                <div key={i} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">{countVal || '—'}</span>
                  <div className="w-full rounded-t bg-[#002f34] transition-all duration-300" style={{ height: `${Math.max(4, height)}%` }} />
                  <span className="text-[10px] font-medium text-gray-400 whitespace-nowrap">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Commission per day chart */}
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white p-3 shadow-xs no-scrollbar sm:p-4">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#002f34]">
            <TrendingUp className="h-4 w-4" />
            Commission per day (last 14 days)
          </h3>
          <div className="flex h-44 min-w-[560px] items-end gap-1.5 sm:gap-2">
            {dayLabels.map((label, i) => {
              const d = new Date();
              d.setDate(d.getDate() - (13 - i));
              const key = d.toISOString().slice(0, 10);
              const amount = commissionPerDayMap.get(key) || 0;
              const height = (amount / maxCommission) * 100;
              return (
                <div key={i} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">{amount ? formatCurrency(amount) : '—'}</span>
                  <div className="w-full rounded-t bg-[#ffce32] transition-all duration-300" style={{ height: `${Math.max(4, height)}%` }} />
                  <span className="text-[10px] font-medium text-gray-400 whitespace-nowrap">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-xs sm:p-4">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#002f34]">
            <Receipt className="h-4 w-4" />
            Recent Payments
          </h3>
          {loading && !stats ? <Skeleton label="Loading..." lines={3} /> : recentPayments.length === 0 ? (
            <EmptyState title="No payments yet" description="Payments will appear here after buyers complete checkout." icon={Receipt} />
          ) : (
            <div className="space-y-2">
              {recentPayments.map((p) => (
                <div key={p._id} className="flex flex-col gap-1 rounded-lg border border-gray-100 bg-gray-50 px-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-gray-900">{p.listing?.title || 'Unknown listing'}</p>
                      <p className="mt-0.5 break-words text-xs text-gray-500">
                        {p.buyer?.name || '—'} → {p.seller?.name || '—'} · {formatDate(p.paidAt || p.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-[#002f34]">{formatCurrency(p.amount)}</p>
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-3 shadow-xs sm:p-4">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold text-[#002f34]">
            <Gavel className="h-4 w-4" />
            Recent Bids
          </h3>
          {loading && !stats ? <Skeleton label="Loading..." lines={3} /> : recentBids.length === 0 ? (
            <EmptyState title="No bids yet" description="Bids will appear here once users start bidding on auctions." icon={Gavel} />
          ) : (
            <div className="space-y-2">
              {recentBids.map((b) => (
                <div key={b._id} className="flex flex-col gap-1 rounded-lg border border-gray-100 bg-gray-50 px-3 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-gray-900">{b.listing?.title || 'Unknown listing'}</p>
                      <p className="mt-0.5 break-words text-xs text-gray-500">
                        {b.bidder?.name || b.bidderName || 'Unknown'} · {formatDate(b.createdAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-[#002f34]">{formatCurrency(b.amount)}</p>
                      {b.amount === (s.summary?.highestBid || 0) && b.amount > 0 && (
                        <span className="mt-1 inline-flex rounded-full border border-yellow-200 bg-yellow-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">Highest</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
