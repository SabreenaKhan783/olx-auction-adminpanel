'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { RefreshCw, Search, Gavel, ArrowRight } from 'lucide-react';

export default function BidsPage() {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    api
      .get('/admin/bids')
      .then(({ data }) => {
        if (cancelled) return;
        setData(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load bids');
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

  const summary = data?.summary || {
    totalBids: 0,
    uniqueBidders: 0,
    auctionsWithBids: 0,
    highestBid: 0,
  };

  // Filter bids
  const filteredBids = useMemo(() => {
    let result = data?.bids || [];
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (b) =>
          (b.listing?.title && b.listing.title.toLowerCase().includes(q)) ||
          (b.bidder?.name && b.bidder.name.toLowerCase().includes(q)) ||
          (b.bidder?.email && b.bidder.email.toLowerCase().includes(q)) ||
          (b.bidderName && b.bidderName.toLowerCase().includes(q))
      );
    }
    if (dateFrom) {
      const from = new Date(dateFrom);
      result = result.filter((b) => new Date(b.createdAt) >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter((b) => new Date(b.createdAt) <= to);
    }
    return result;
  }, [data, search, dateFrom, dateTo]);

  // Summary
  const filteredSummary = useMemo(() => {
    const uniqueBidders = new Set();
    let totalAmount = 0;
    filteredBids.forEach((b) => {
      if (b.bidder?._id) uniqueBidders.add(b.bidder._id.toString());
      else if (b.bidderName) uniqueBidders.add(b.bidderName);
      totalAmount += b.amount || 0;
    });
    return {
      totalBids: filteredBids.length,
      uniqueBidders: uniqueBidders.size,
      totalAmount,
    };
  }, [filteredBids]);

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="User Bids"
        description="Read-only view of every bid placed by buyers and sellers. Admin accounts cannot bid on auctions."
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
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Total Bids</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {filteredSummary.totalBids.toLocaleString('en-PK')}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            of {summary.totalBids.toLocaleString('en-PK')} total
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Unique Bidders</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {filteredSummary.uniqueBidders.toLocaleString('en-PK')}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            {summary.uniqueBidders.toLocaleString('en-PK')} total
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Auctions</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {summary.auctionsWithBids.toLocaleString('en-PK')}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">with bids</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Highest Bid</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {formatCurrency(summary.highestBid)}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">all time</p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="relative col-span-2 w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search listing, bidder name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white pl-9 pr-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20"
            />
          </div>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20 sm:w-auto"
          />
          <span className="hidden items-center text-xs text-gray-400 sm:flex">to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20"
          />
        </div>

        {search || dateFrom || dateTo ? (
          <button
            onClick={() => {
              setSearch('');
              setDateFrom('');
              setDateTo('');
            }}
            className="self-start rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-bold text-gray-600 shadow-sm transition hover:bg-gray-50 active:bg-gray-100"
          >
            Clear filters
          </button>
        ) : null}
      </div>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} label="Loading bids..." lines={1} />
          ))}
        </div>
      ) : filteredBids.length === 0 ? (
        <EmptyState
          title="No bids found"
          description="No bids match your search criteria."
          icon={Gavel}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
          {/* Stacked cards below md, full table from md up */}
          <div className="divide-y divide-gray-100 md:hidden">
            {filteredBids.map((bid) => (
              <div key={bid._id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-gray-900">{bid.listing?.title || 'Deleted listing'}</p>
                    <p className="text-xs capitalize text-gray-400">
                      {bid.listing?.category || '—'}
                      {bid.listing?.city ? ` · ${bid.listing.city}` : ''}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-[#002f34]">{formatCurrency(bid.amount)}</p>
                </div>
                <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-gray-500">
                  <span>Bidder</span>
                  <span className="truncate text-right font-semibold text-gray-700">
                    {bid.bidder?.name || bid.bidderName || 'Deleted user'}
                  </span>
                  <span>Email</span>
                  <span className="break-all text-right">{bid.bidder?.email || '—'}</span>
                  <span>Auction</span>
                  <span className="text-right capitalize">
                    {bid.listing?.status || 'unknown'} · {formatCurrency(bid.listing?.currentBid || 0)}
                  </span>
                  <span>Placed</span>
                  <span className="text-right">{formatDate(bid.createdAt)}</span>
                </div>
                {bid.listing?._id ? (
                  <Link
                    href={`/bids/${bid.listing._id}`}
                    className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-[#002f34] bg-[#002f34] px-2.5 py-2 text-xs font-bold text-white transition hover:bg-[#003d44]"
                  >
                    View bids
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null}
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto no-scrollbar md:block">
            <table className="w-full min-w-[640px] divide-y divide-gray-100 text-left text-sm lg:min-w-[900px]">
              <thead className="bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="hidden px-4 py-3 lg:table-cell">Time</th>
                  <th className="px-4 py-3">Listing</th>
                  <th className="px-4 py-3">Bidder</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="hidden px-4 py-3 md:table-cell">Auction</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredBids.map((bid) => (
                  <tr key={bid._id} className="align-top">
                    <td className="hidden whitespace-nowrap px-4 py-3 text-sm text-gray-500 lg:table-cell">
                      {formatDate(bid.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-sm font-bold text-gray-900">{bid.listing?.title || 'Deleted listing'}</p>
                      <p className="text-xs capitalize text-gray-400">
                        {bid.listing?.category || '—'}
                        {bid.listing?.city ? ` · ${bid.listing.city}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      <p className="text-sm font-semibold">
                        {bid.bidder?.name || bid.bidderName || 'Deleted user'}
                      </p>
                      <p className="break-all text-xs text-gray-400">{bid.bidder?.email || '—'}</p>
                      {bid.bidder?.phone ? <p className="text-xs text-gray-400">{bid.bidder.phone}</p> : null}
                      {bid.bidder?.role && bid.bidder.role !== 'buyer' ? (
                        <span className="mt-1 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold capitalize text-amber-800">
                          {bid.bidder.role}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="text-sm font-bold text-[#002f34]">{formatCurrency(bid.amount)}</p>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <p className="text-sm font-semibold capitalize text-gray-700">
                        {bid.listing?.status || 'unknown'}
                      </p>
                      <p className="text-xs text-gray-400">
                        Current: {formatCurrency(bid.listing?.currentBid || 0)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {bid.listing?._id ? (
                        <Link
                          href={`/bids/${bid.listing._id}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#002f34] bg-[#002f34] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#003d44] whitespace-nowrap"
                        >
                          View bids
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Summary row */}
      {!loading && filteredBids.length > 0 && (
        <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm font-medium text-gray-600 shadow-sm">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Filtered: <strong className="text-[#002f34">{filteredSummary.totalBids} bids</strong>
            </span>
            <span>
              Total amount: <strong className="text-[#002f34">{formatCurrency(filteredSummary.totalAmount)}</strong>
            </span>
            <span>
              Unique bidders: <strong className="text-[#002f34">{filteredSummary.uniqueBidders}</strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
