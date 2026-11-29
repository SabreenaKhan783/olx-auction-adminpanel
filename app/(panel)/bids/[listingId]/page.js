'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { ArrowLeft, Gavel, TrendingUp } from 'lucide-react';

function useFetchBids(listingId, user) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || user.role !== 'admin') return;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/admin/listings/${listingId}/bids`);
        setData(data);
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load bids for this listing');
      } finally {
        setLoading(false);
      }
    })();
  }, [user, listingId]);

  return { data, loading, error };
}

export default function ListingBidsPage({ params }) {
  const { listingId } = use(params);
  const user = useAuthStore((s) => s.user);
  const { data, loading, error } = useFetchBids(listingId, user);

  if (!user || user.role !== 'admin') return null;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton label="Loading..." lines={2} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <ErrorState message={error} />
      </div>
    );
  }

  if (!data) {
    return null;
  }

  const { listing, bids, winner } = data;
  const highestBid = bids.reduce((max, b) => (b.amount > max.amount ? b : max), { amount: 0 });

  return (
    <div className="space-y-6">
      <Link
        href="/bids"
        className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-600 transition hover:bg-gray-50"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Bids
      </Link>

      <PageHeader
        title={listing.title}
        description={`Category: ${listing.category} · Current bid: ${formatCurrency(listing.currentBid)}`}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Status</p>
          <p className="mt-1 break-words text-base font-black text-[#002f34] sm:text-lg"><StatusBadge status={listing.status} /></p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Starting Price</p>
          <p className="mt-1 break-words text-base font-black text-[#002f34] sm:text-lg">{formatCurrency(listing.startingPrice)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Current Bid</p>
          <p className="mt-1 break-words text-base font-black text-[#002f34] sm:text-lg">{formatCurrency(listing.currentBid)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">End Time</p>
          <p className="mt-1 break-words text-base font-black text-[#002f34] sm:text-lg">{formatDate(listing.endsAt)}</p>
        </div>
      </div>

      {listing.status === 'sold' && winner && (
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 shadow-xs">
          <div className="flex items-start gap-2">
            <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-bold text-amber-800">Winner</p>
              <p className="text-xs font-medium text-amber-700">
                {winner.name} · {winner.email || 'No email'}
              </p>
              <p className="text-xs font-bold text-amber-800">Winning bid: {formatCurrency(highestBid.amount)}</p>
            </div>
          </div>
        </div>
      )}

      {bids.length === 0 ? (
        <EmptyState
          title="No bids yet"
          description="This listing has not received any bids yet."
          icon={Gavel}
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-xs no-scrollbar">
          <table className="w-full min-w-[440px] divide-y divide-gray-100 text-left text-xs">
            <thead className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Bidder</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3 text-center">Badge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {[...bids]
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .map((bid) => {
                  const isHighest = bid.amount === highestBid.amount;
                  return (
                    <tr key={bid._id} className="align-top">
                      <td className="px-4 py-3 text-gray-500">{formatDate(bid.createdAt)}</td>
                      <td className="px-4 py-3 text-gray-700">
                        <p className="font-semibold">{bid.bidder?.name || bid.bidderName || 'Unknown'}</p>
                        <p className="text-[11px] text-gray-400">{bid.bidder?.email || '—'}</p>
                        {bid.bidder?.phone ? <p className="text-[10px] text-gray-400">{bid.bidder.phone}</p> : null}
                      </td>
                      <td className="px-4 py-3">
                        <p className={`font-bold ${isHighest ? 'text-amber-600' : 'text-[#002f34]'}`}>
                          {formatCurrency(bid.amount)}
                        </p>
                        {isHighest && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-yellow-200 bg-yellow-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <TrendingUp className="h-3 w-3" /> Highest bid
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {isHighest ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-yellow-200 bg-yellow-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <TrendingUp className="h-3 w-3" /> Highest
                          </span>
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-500">
        Total bids: <strong className="text-[#002f34]">{bids.length}</strong> · Highest:{' '}
        <strong className="text-[#002f34]">{formatCurrency(highestBid.amount)}</strong>
      </div>
    </div>
  );
}
