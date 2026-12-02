'use client';

import { useEffect, useState, useMemo } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Pagination from '@/components/ui/Pagination';
import Skeleton from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { RefreshCw, Search, Trophy, CheckCircle, Clock } from 'lucide-react';

export default function WinnersPage() {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    api
      .get('/admin/winners', { params: { page, limit: 20 } })
      .then(({ data }) => {
        if (cancelled) return;
        setData(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load winners');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, page, reloadKey]);

  const goToPage = (pageNum) => {
    if (pageNum === page) return;
    setLoading(true);
    setError('');
    setPage(pageNum);
  };

  const refresh = () => {
    setLoading(true);
    setError('');
    if (page === 1) {
      setReloadKey((k) => k + 1);
    } else {
      setPage(1);
    }
  };

  const retry = () => {
    setLoading(true);
    setError('');
    setReloadKey((k) => k + 1);
  };

  const winners = useMemo(() => data?.winners || [], [data]);
  const pagination = data?.pagination || { page: 1, total: 0, pages: 0 };

  const filteredWinners = useMemo(() => {
    if (!search) return winners;
    const q = search.toLowerCase();
    return winners.filter(
      (w) =>
        w.listing.title.toLowerCase().includes(q) ||
        (w.winner?.name && w.winner.name.toLowerCase().includes(q)) ||
        (w.winner?.email && w.winner.email.toLowerCase().includes(q)) ||
        w.listing.city.toLowerCase().includes(q) ||
        (w.listing.category && w.listing.category.toLowerCase().includes(q))
    );
  }, [winners, search]);

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Winners"
        description="Sold or ended listings with the winner and payment status."
        actions={
          <button
            onClick={refresh}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#002f34]" />
            Refresh
          </button>
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <Trophy className="h-3.5 w-3.5" /> Sold
          </p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {winners.filter((w) => w.listing.status === 'sold').length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Paid</p>
          <p className="mt-1 text-xl font-black text-emerald-700 tracking-tight">
            {winners.filter((w) => w.paymentStatus === 'paid').length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Unpaid</p>
          <p className="mt-1 text-xl font-black text-amber-700 tracking-tight">
            {winners.filter((w) => w.paymentStatus === 'unpaid').length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Total Winning Bids</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {formatCurrency(
              winners.reduce((sum, w) => sum + (w.winningBid || 0), 0)
            )}
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative w-full sm:max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search winner, listing, city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-xl border border-gray-300 bg-white pl-9 pr-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20"
        />
      </div>

      {error ? <ErrorState message={error} onRetry={retry} /> : null}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} label="Loading winners..." lines={1} />
          ))}
        </div>
      ) : filteredWinners.length === 0 ? (
        <EmptyState
          title="No winners yet"
          description="Winners will appear here once auctions end with winning bids."
          icon={Trophy}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
            {/* Stacked cards below md, full table from md up */}
            <div className="divide-y divide-gray-100 md:hidden">
              {filteredWinners.map((w) => (
                <div key={w.listing._id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-gray-900">{w.listing.title}</p>
                      <p className="text-xs capitalize text-gray-400">
                        {w.listing.category} · {w.listing.city}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-[#002f34]">{formatCurrency(w.winningBid)}</p>
                  </div>
                  <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span>Winner</span>
                    <span className="truncate text-right font-semibold text-gray-700">
                      {w.winner?.name || 'No winner'}
                    </span>
                    <span>Email</span>
                    <span className="break-all text-right">{w.winner?.email || '—'}</span>
                    <span>Bids</span>
                    <span className="text-right">{w.bidCount}</span>
                    <span>Ended</span>
                    <span className="text-right">{formatDate(w.endsAt)}</span>
                  </div>
                  {w.paymentStatus === 'paid' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle className="h-3.5 w-3.5" /> Paid
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                      <Clock className="h-3.5 w-3.5" /> Unpaid
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto no-scrollbar md:block">
              <table className="w-full min-w-[560px] divide-y divide-gray-100 text-left text-sm lg:min-w-[860px]">
                <thead className="bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Listing</th>
                    <th className="hidden px-4 py-3 md:table-cell">Category</th>
                    <th className="px-4 py-3">Winner</th>
                    <th className="px-4 py-3">Winning Bid</th>
                    <th className="hidden px-4 py-3 sm:table-cell">Bids</th>
                    <th className="hidden px-4 py-3 lg:table-cell">Auction Ended</th>
                    <th className="px-4 py-3">Payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredWinners.map((w) => (
                    <tr key={w.listing._id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 text-sm">{w.listing.title}</p>
                        <p className="text-xs text-gray-400">{w.listing.city}</p>
                      </td>
                      <td className="hidden px-4 py-3 capitalize text-gray-600 text-sm md:table-cell">{w.listing.category}</td>
                      <td className="px-4 py-3 text-gray-700">
                        <p className="font-semibold text-sm">{w.winner?.name || 'No winner'}</p>
                        <p className="break-all text-xs text-gray-400">{w.winner?.email || ''}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-[#002f34] text-sm">
                        {formatCurrency(w.winningBid)}
                      </td>
                      <td className="hidden px-4 py-3 text-gray-500 text-sm sm:table-cell">{w.bidCount}</td>
                      <td className="hidden whitespace-nowrap px-4 py-3 text-gray-500 text-sm lg:table-cell">{formatDate(w.endsAt)}</td>
                      <td className="px-4 py-3">
                        {w.paymentStatus === 'paid' ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
                            <CheckCircle className="h-3.5 w-3.5" /> Paid
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> Unpaid
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          {pagination.pages > 1 && (
            <Pagination page={pagination.page} totalPages={pagination.pages} onPageChange={goToPage} />
          )}
        </>
      )}
    </div>
  );
}
