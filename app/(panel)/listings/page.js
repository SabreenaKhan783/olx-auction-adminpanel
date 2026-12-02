'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Modal from '@/components/ui/Modal';
import Skeleton from '@/components/ui/Skeleton';
import { showToast } from '@/components/ui/Toast';
import { formatDate, formatCurrency } from '@/lib/utils';
import { RefreshCw, Search, ShieldCheck } from 'lucide-react';

export default function ListingsPage() {
  const user = useAuthStore((s) => s.user);
  const [rows, setRows] = useState([]);
  const [inspectors, setInspectors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedListing, setSelectedListing] = useState(null);
  const [assignLoading, setAssignLoading] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    Promise.all([api.get('/admin/assignments'), api.get('/admin/inspectors')])
      .then(([assignRes, inspectorRes]) => {
        if (cancelled) return;
        setRows(assignRes.data.assignments || []);
        setInspectors(inspectorRes.data.inspectors || []);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load listings');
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

  const openAssignModal = (listing) => {
    setSelectedListing(listing);
    setAssignModalOpen(true);
  };

  const handleAssign = async (inspectorId) => {
    if (!selectedListing) return;
    setAssignLoading(true);
    try {
      const { data } = await api.patch(`/admin/listings/${selectedListing.listing._id}/inspection`, {
        inspectorId,
      });
      showToast(data.message || 'Inspector assigned successfully', 'success');
      setAssignModalOpen(false);
      setSelectedListing(null);
      refresh();
    } catch (err) {
      showToast(err.response?.data?.message || err.message || 'Failed to assign inspector', 'error');
    } finally {
      setAssignLoading(false);
    }
  };

  if (!user || user.role !== 'admin') return null;

  const filteredRows = rows
    .filter((row) => {
      if (filter === 'needs' && row.inspection?.inspector) return false;
      return true;
    })
    .filter((row) => {
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        row.listing.title.toLowerCase().includes(q) ||
        row.listing.category.toLowerCase().includes(q) ||
        row.listing.city.toLowerCase().includes(q) ||
        (row.listing.seller?.name && row.listing.seller.name.toLowerCase().includes(q)) ||
        (row.inspection?.inspector?.name && row.inspection.inspector.name.toLowerCase().includes(q))
      );
    });

  const needsInspection = rows.filter(
    (row) => !row.inspection?.inspector && !row.listing.verified
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Listings & Inspection"
        description="Assign or reassign the Inspection Officer to listings. The officer inspects the item and submits a report."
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

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold shadow-sm transition ${
              filter === 'all'
                ? 'bg-[#002f34] text-white shadow-xs'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            All ({rows.length})
          </button>
          <button
            onClick={() => setFilter('needs')}
            className={`rounded-xl px-3 py-1.5 text-sm font-bold shadow-sm transition ${
              filter === 'needs'
                ? 'bg-[#002f34] text-white shadow-xs'
                : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            Needs Officer ({needsInspection})
          </button>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search listings, sellers, inspectors..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-gray-300 bg-white pl-9 pr-3 py-2 text-sm shadow-sm focus:border-[#002f34] focus:outline-none focus:ring-2 focus:ring-[#002f34] focus:ring-opacity-20"
          />
        </div>
      </div>

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} label="Loading listings..." lines={1} />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <EmptyState
          title="Nothing to show"
          description={
            filter === 'needs'
              ? 'Every live listing already has the Inspection Officer attached.'
              : 'No listings match your search.'
          }
          icon={ShieldCheck}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs">
          {/* Stacked cards below md, full table from md up */}
          <div className="divide-y divide-gray-100 md:hidden">
            {filteredRows.map(({ listing, inspection }) => {
              const inspector = inspection?.inspector || null;
              const locked = inspection && ['in_progress', 'approved'].includes(inspection.status);
              return (
                <div key={listing._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-gray-900">{listing.title}</p>
                      <p className="text-xs capitalize text-gray-400">
                        {listing.category} · {listing.city}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusBadge status={listing.status} />
                      {listing.verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> Verified
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-gray-500">
                    <span>Seller</span>
                    <span className="truncate text-right font-semibold text-gray-700">
                      {listing.seller?.name || 'Unknown'}
                    </span>
                    <span>Inspection</span>
                    <span className="text-right">
                      {inspection ? <StatusBadge status={inspection.status} /> : 'No inspection'}
                    </span>
                    <span>Inspector</span>
                    <span className="truncate text-right font-semibold text-gray-700">
                      {inspector ? inspector.name || inspector.email : 'Unassigned'}
                    </span>
                    <span>Created</span>
                    <span className="text-right">{formatDate(listing.createdAt)}</span>
                  </div>

                  {locked ? (
                    <p className="text-center text-xs font-medium text-gray-400">
                      {inspection.status === 'approved' ? 'Approved' : 'In progress'}
                    </p>
                  ) : (
                    <button
                      onClick={() => openAssignModal({ listing, inspection })}
                      className="w-full rounded-lg bg-[#002f34] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#003d44]"
                    >
                      {inspector ? 'Reassign Inspector' : 'Assign Inspector'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="hidden overflow-x-auto no-scrollbar md:block">
            <table className="w-full min-w-[680px] divide-y divide-gray-100 text-left text-sm lg:min-w-[960px]">
              <thead className="bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500">
                <tr>
                  <th className="px-4 py-3">Listing</th>
                  <th className="hidden px-4 py-3 md:table-cell">Category</th>
                  <th className="px-4 py-3">Seller</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Inspection</th>
                  <th className="px-4 py-3">Inspector</th>
                  <th className="hidden px-4 py-3 lg:table-cell">Created</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredRows.map(({ listing, inspection }) => {
                  const inspector = inspection?.inspector || null;
                  const locked = inspection && ['in_progress', 'approved'].includes(inspection.status);
                  return (
                    <tr key={listing._id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900 text-sm">{listing.title}</p>
                        {listing.verified ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                            <ShieldCheck className="h-3.5 w-3.5" /> Verified
                          </span>
                        ) : null}
                      </td>
                      <td className="hidden px-4 py-3 capitalize text-gray-600 text-sm md:table-cell">{listing.category}</td>
                      <td className="px-4 py-3 text-gray-600">
                        <p className="font-medium text-sm">{listing.seller?.name || 'Unknown'}</p>
                        <p className="break-all text-xs text-gray-400">{listing.seller?.email}</p>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={listing.status} /></td>
                      <td className="px-4 py-3">
                        {inspection ? (
                          <>
                            <StatusBadge status={inspection.status} />
                            {inspection.assignedAt ? (
                              <p className="mt-1 text-xs text-gray-400">
                                Assigned {formatDate(inspection.assignedAt)}
                              </p>
                            ) : null}
                          </>
                        ) : (
                          <span className="text-gray-400 text-sm">No inspection</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {inspector ? (
                          <>
                            <p className="font-medium text-sm">{inspector.name || inspector.email}</p>
                            <p className="break-all text-xs text-gray-400">
                              {inspector.email} · {inspection.status}
                            </p>
                          </>
                        ) : (
                          <span className="text-gray-400 text-sm">Unassigned</span>
                        )}
                      </td>
                      <td className="hidden whitespace-nowrap px-4 py-3 text-gray-500 text-sm lg:table-cell">{formatDate(listing.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {locked ? (
                          <span className="text-xs text-gray-400">
                            {inspection.status === 'approved' ? 'Approved' : 'In progress'}
                          </span>
                        ) : (
                          <button
                            onClick={() => openAssignModal({ listing, inspection })}
                            className="rounded-lg bg-[#002f34] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#003d44]"
                          >
                            {inspector ? 'Reassign' : 'Assign'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assign inspector modal */}
      <Modal
        open={assignModalOpen}
        onClose={() => {
          setAssignModalOpen(false);
          setSelectedListing(null);
        }}
        title="Assign Inspection Officer"
      >
        {selectedListing && (
          <>
            <p className="mb-3 text-sm font-medium text-gray-600">
              Listing:{' '}
              <span className="font-bold text-[#002f34]">{selectedListing.listing.title}</span>
            </p>

            {inspectors.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-medium text-amber-800">
                No Inspection Officer account exists yet. Register one with the Inspector role.
              </div>
            ) : (
              <div className="space-y-2">
                {inspectors.map((inspector) => (
                  <button
                    key={inspector._id}
                    onClick={() => handleAssign(inspector._id)}
                    disabled={assignLoading || inspector.status !== 'active'}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors ${
                      assignLoading || inspector.status !== 'active'
                        ? 'border-gray-200 bg-gray-100 cursor-not-allowed'
                        : 'border-gray-200 bg-white hover:border-[#002f34] hover:bg-gray-50 shadow-sm'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sm text-gray-900">
                        {inspector.name || inspector.email}
                      </p>
                      <p className="text-xs text-gray-500">{inspector.email}</p>
                      <div className="mt-1 flex items-center gap-2">
                        <StatusBadge status={inspector.status} />
                        <span className="text-xs text-gray-400">
                          {inspector.activeInspections || 0} active inspections
                        </span>
                      </div>
                    </div>
                    {inspector.status !== 'active' && (
                      <span className="text-xs font-medium text-amber-600">Inactive</span>
                    )}
                  </button>
                ))}
              </div>
            )}

            <p className="mt-3 text-xs text-gray-400">
              Note: This platform supports only one Inspection Officer account.
            </p>
          </>
        )}
      </Modal>
    </div>
  );
}
