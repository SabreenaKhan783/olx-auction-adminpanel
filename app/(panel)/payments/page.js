'use client';

import { useEffect, useState, useMemo } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import { formatCurrency, formatDate } from '@/lib/utils';
import { RefreshCw, Search, Download, Copy, Check } from 'lucide-react';

const STATUS_STYLES = {
  completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  cancelled: 'border-gray-200 bg-gray-100 text-gray-700',
  failed: 'border-red-200 bg-red-50 text-red-700',
};

export default function PaymentsPage() {
  const user = useAuthStore((s) => s.user);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    api
      .get('/payments/admin')
      .then(({ data }) => {
        if (cancelled) return;
        setData(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load payments');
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

  const payments = useMemo(() => data?.payments || [], [data]);
  const summary = data?.summary || {
    totalTransactions: 0,
    completedCount: 0,
    pendingCount: 0,
    failedCount: 0,
    grossCollected: 0,
    commissionEarned: 0,
    sellerPayouts: 0,
  };

  // Mismatch info
  const mismatches = useMemo(() => {
    return payments.filter((p) => {
      const diff = (p.commissionAmount || 0) + (p.sellerPayout || 0) - (p.amount || 0);
      return Math.abs(diff) > 0.01;
    });
  }, [payments]);

  // Filtered payments
  const filteredPayments = useMemo(() => {
    let result = payments;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          (p.listing?.title && p.listing.title.toLowerCase().includes(q)) ||
          (p.buyer?.name && p.buyer.name.toLowerCase().includes(q)) ||
          (p.buyer?.email && p.buyer.email.toLowerCase().includes(q)) ||
          (p.seller?.name && p.seller.name.toLowerCase().includes(q)) ||
          (p.seller?.email && p.seller.email.toLowerCase().includes(q))
      );
    }
    if (statusFilter !== 'all') {
      result = result.filter((p) => p.status === statusFilter);
    }
    if (dateFrom) {
      const from = new Date(dateFrom);
      result = result.filter((p) => new Date(p.createdAt) >= from);
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter((p) => new Date(p.createdAt) <= to);
    }
    return result;
  }, [payments, search, statusFilter, dateFrom, dateTo]);

  // Computed summary for filtered
  const filteredSummary = useMemo(() => {
    let gross = 0,
      commission = 0,
      payout = 0,
      count = 0;
    filteredPayments.forEach((p) => {
      if (p.status === 'completed') {
        gross += p.amount || 0;
        commission += p.commissionAmount || 0;
        payout += p.sellerPayout || 0;
        count++;
      }
    });
    return { grossCollected: gross, commissionEarned: commission, sellerPayouts: payout, completedCount: count };
  }, [filteredPayments]);

  const handleExportCsv = () => {
    const headers = [
      'Listing',
      'Winner (Buyer)',
      'Seller',
      'Winning Bid',
      'Commission Amount',
      'Commission %',
      'Seller Payout',
      'Status',
      'Paid On',
      'Stripe Payment ID',
    ];
    const rows = filteredPayments.map((p) => [
      `"${(p.listing?.title || '').replace(/\"/g, '""')}"`,
      `"${p.buyer?.name || ''}"`,
      `"${p.seller?.name || ''}"`,
      p.amount || 0,
      p.commissionAmount || 0,
      p.commissionAmount && p.amount ? ((p.commissionAmount / p.amount) * 100).toFixed(2) : 0,
      p.sellerPayout || 0,
      p.status,
      p.paidAt ? formatDate(p.paidAt) : '',
      p.stripePaymentIntentId || p.stripeSessionId || '',
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyStripeId = (id, e) => {
    e.stopPropagation();
    navigator.clipboard.writeText(id || '');
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Management"
        description="Every Stripe transaction on the platform, with commission and payout breakdown."
        actions={
          [
            <button
              key="export"
              onClick={handleExportCsv}
              disabled={filteredPayments.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV ({filteredPayments.length})
            </button>,
            <button
              key="refresh"
              onClick={refresh}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 transition hover:bg-gray-50"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#002f34]" />
              Refresh
            </button>,
          ]
        }
      />

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Transactions</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {filteredPayments.length.toLocaleString('en-PK')}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">
            {summary.totalTransactions.toLocaleString('en-PK')} total · {summary.completedCount} completed
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Collected</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {formatCurrency(filteredSummary.grossCollected)}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">{formatCurrency(summary.grossCollected)} total</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Commission</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {formatCurrency(filteredSummary.commissionEarned)}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">{formatCurrency(summary.commissionEarned)} total</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Seller Payouts</p>
          <p className="mt-1 break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl">
            {formatCurrency(filteredSummary.sellerPayouts)}
          </p>
          <p className="mt-0.5 text-xs text-gray-400">{formatCurrency(summary.sellerPayouts)} total</p>
        </div>
      </div>

      {summary.completedCount !== undefined &&
        summary.pendingCount !== undefined &&
        summary.failedCount !== undefined && (
          <p className="text-xs font-medium text-gray-500">
            {summary.completedCount} completed · {summary.pendingCount} pending ·{' '}
            {summary.failedCount} failed
          </p>
        )}

      {mismatches.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800">
          <span className="flex items-center gap-1.5">
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" width={16} height={16}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            {mismatches.length} row(s) where commission + payout ≠ amount
          </span>
        </div>
      )}

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} label="Loading payments..." lines={1} />
          ))}
        </div>
      ) : filteredPayments.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          description="Payments appear here as soon as a winning buyer completes Stripe checkout."
          icon={Download}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
          {/* Stacked cards below xl, full table from xl up (10 columns need the room) */}
          <div className="divide-y divide-gray-100 xl:hidden">
            {filteredPayments.map((payment) => {
              const isMismatch =
                Math.abs(
                  (payment.commissionAmount || 0) + (payment.sellerPayout || 0) -
                    (payment.amount || 0)
                ) > 0.01;
              const commissionPct =
                payment.amount > 0 ? ((payment.commissionAmount || 0) / payment.amount) * 100 : 0;
              const stripeId = payment.stripePaymentIntentId || payment.stripeSessionId || '';

              return (
                <div key={payment._id} className={`space-y-2 p-4 ${isMismatch ? 'bg-amber-50/50' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-gray-900">
                        {payment.listing?.title || 'Deleted listing'}
                      </p>
                      <p className="text-xs text-gray-400">
                        {formatDate(payment.paidAt || payment.createdAt)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold text-gray-900">{formatCurrency(payment.amount)}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${STATUS_STYLES[payment.status] || STATUS_STYLES.pending}`}
                    >
                      {payment.status}
                    </span>
                    {payment.failureReason ? (
                      <span className="text-xs text-red-600">{payment.failureReason}</span>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span>Buyer</span>
                    <span className="truncate text-right font-semibold text-gray-700">{payment.buyer?.name || '—'}</span>
                    <span>Seller</span>
                    <span className="truncate text-right font-semibold text-gray-700">{payment.seller?.name || '—'}</span>
                    <span>Commission</span>
                    <span className="text-right font-medium text-teal-800">
                      {formatCurrency(payment.commissionAmount)} ({commissionPct.toFixed(1)}%)
                    </span>
                    <span>Payout</span>
                    <span className="text-right font-medium text-gray-900">{formatCurrency(payment.sellerPayout)}</span>
                  </div>

                  <button
                    onClick={(e) => copyStripeId(stripeId, e)}
                    className={`flex w-full items-center justify-center gap-1 truncate rounded-lg border border-gray-200 bg-white px-2 py-2 text-xs font-mono text-gray-600 transition hover:border-[#002f34] hover:bg-gray-50 ${
                      copiedId === stripeId ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : ''
                    }`}
                  >
                    {copiedId === stripeId ? (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{stripeId ? `${stripeId.slice(0, 20)}...` : 'No Stripe ID'}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto no-scrollbar xl:block">
            <table className="w-full min-w-[900px] divide-y divide-gray-100 text-left text-sm">
              <thead className="bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Listing</th>
                  <th className="px-4 py-3">Winner (Buyer)</th>
                  <th className="hidden px-4 py-3 md:table-cell">Seller</th>
                  <th className="px-4 py-3">Winning Bid</th>
                  <th className="px-4 py-3">Commission</th>
                  <th className="px-4 py-3">Payout</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Paid On</th>
                  <th className="hidden px-4 py-3 xl:table-cell">Stripe ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredPayments.map((payment) => {
                  const isMismatch =
                    Math.abs(
                      (payment.commissionAmount || 0) + (payment.sellerPayout || 0) -
                        (payment.amount || 0)
                    ) > 0.01;
                  const commissionPct =
                    payment.amount > 0
                      ? ((payment.commissionAmount || 0) / payment.amount) * 100
                      : 0;
                  const stripeId =
                    payment.stripePaymentIntentId || payment.stripeSessionId || '';

                  return (
                    <tr key={payment._id} className={`align-top ${isMismatch ? 'bg-amber-50/50' : ''}`}>
                      <td className="px-4 py-3 text-gray-500 text-sm">
                        {formatDate(payment.paidAt || payment.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 text-sm">
                          {payment.listing?.title || 'Deleted listing'}
                        </p>
                        <p className="text-xs text-gray-400">{payment.listing?._id || ''}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        <p className="font-semibold text-sm">{payment.buyer?.name || '—'}</p>
                        <p className="text-xs text-gray-400">{payment.buyer?.email}</p>
                      </td>
                      <td className="hidden px-4 py-3 text-gray-700 md:table-cell">
                        <p className="font-semibold text-sm">{payment.seller?.name || '—'}</p>
                        <p className="break-all text-xs text-gray-400">{payment.seller?.email}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900 text-sm">
                        {formatCurrency(payment.amount)}
                      </td>
                      <td className="px-4 py-3 text-teal-800 font-medium text-sm">
                        {formatCurrency(payment.commissionAmount)}
                        <span className="ml-1 text-gray-400 text-xs">({commissionPct.toFixed(1)}%)</span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900 text-sm">
                        {formatCurrency(payment.sellerPayout)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${STATUS_STYLES[payment.status] || STATUS_STYLES.pending}`}
                        >
                          {payment.status}
                        </span>
                        {payment.failureReason ? (
                          <p className="mt-1 max-w-[200px] text-xs text-red-600">{payment.failureReason}</p>
                        ) : null}
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-3 text-gray-500 text-sm xl:table-cell">
                        {payment.paidAt ? formatDate(payment.paidAt) : '—'}
                      </td>
                      <td className="hidden px-4 py-3 xl:table-cell">
                        <button
                          onClick={(e) => copyStripeId(stripeId, e)}
                          className={`flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-mono text-gray-600 transition hover:border-[#002f34] hover:bg-gray-50 ${
                            copiedId === stripeId ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : ''
                          }`}
                        >
                          {copiedId === stripeId ? (
                            <>
                              <Check className="h-3.5 w-3.5" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span className="truncate max-w-[120px] inline-block">
                                {stripeId.slice(0, 20)}...
                              </span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="col-span-2 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20 sm:w-auto"
          >
            <option value="all">All statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <div className="relative col-span-2 w-full sm:max-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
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
      </div>
    </div>
  );
}
