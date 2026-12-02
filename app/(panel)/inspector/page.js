'use client';

import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import useAuthStore from '@/store/authStore';
import PageHeader from '@/components/layout/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import ErrorState from '@/components/ui/ErrorState';
import Skeleton from '@/components/ui/Skeleton';
import { RefreshCw, ShieldCheck, Mail, Phone, CheckCircle2 } from 'lucide-react';

const PROGRESS_STEPS = [
  { key: 'assigned', label: 'Assigned', bar: 'bg-blue-500', dot: 'bg-blue-500' },
  { key: 'in_progress', label: 'In Progress', bar: 'bg-indigo-500', dot: 'bg-indigo-500' },
  {
    key: 'requires_reinspection',
    label: 'Reinspection',
    bar: 'bg-orange-500',
    dot: 'bg-orange-500',
  },
  { key: 'completed', label: 'Completed', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { key: 'rejected', label: 'Rejected', bar: 'bg-red-500', dot: 'bg-red-500' },
];

function inspectorIdOf(inspection) {
  const inspector = inspection?.inspector;
  if (!inspector) return null;
  return typeof inspector === 'string' ? inspector : inspector._id;
}

function countByStatus(assignments, inspectorId) {
  const counts = { total: 0, assigned: 0, in_progress: 0, requires_reinspection: 0, completed: 0, rejected: 0 };

  assignments.forEach(({ inspection }) => {
    if (!inspection || inspectorIdOf(inspection) !== inspectorId) return;
    counts.total += 1;
    // The backend uses both `approved` and `completed` for a finished inspection.
    const status = inspection.status === 'approved' ? 'completed' : inspection.status;
    if (status in counts && status !== 'total') counts[status] += 1;
  });

  return counts;
}

export default function InspectorPage() {
  const user = useAuthStore((s) => s.user);
  const [inspectors, setInspectors] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [assignmentsLoaded, setAssignmentsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  // Both requests run together so the workload list appears in one round trip.
  useEffect(() => {
    if (user?.role !== 'admin') return;
    let cancelled = false;
    Promise.all([
      api.get('/admin/inspectors'),
      // Workload counts come from the assignments list; if that call fails the
      // page still renders the inspector account with the backend's summary.
      api.get('/admin/assignments').catch(() => null),
    ])
      .then(([inspectorRes, assignmentRes]) => {
        if (cancelled) return;
        setInspectors(inspectorRes.data.inspectors || []);
        setAssignments(assignmentRes?.data?.assignments || []);
        setAssignmentsLoaded(!!assignmentRes);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.response?.data?.message || err.message || 'Failed to load inspectors');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, reloadKey]);

  const progressById = useMemo(() => {
    const map = {};
    inspectors.forEach((inspector) => {
      map[inspector._id] = countByStatus(assignments, inspector._id);
    });
    return map;
  }, [inspectors, assignments]);

  const refresh = () => {
    setLoading(true);
    setError('');
    setReloadKey((k) => k + 1);
  };

  if (!user || user.role !== 'admin') return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inspector"
        description="Inspection Officer accounts and the progress of every inspection assigned to them."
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

      {error ? <ErrorState message={error} onRetry={refresh} /> : null}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Skeleton key={i} label="Loading inspector..." lines={3} />
          ))}
        </div>
      ) : inspectors.length === 0 ? (
        <EmptyState
          title="No Inspection Officer account"
          description="Register an account with the Inspector role to get started."
          icon={ShieldCheck}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {inspectors.map((inspector) => {
            const counts = progressById[inspector._id] || countByStatus([], inspector._id);
            const liveWorkload = assignmentsLoaded ? counts.total : inspector.activeInspections || 0;
            const completed = counts.completed;
            const completionRate = counts.total > 0 ? Math.round((completed / counts.total) * 100) : 0;
            const hasProgress = counts.total > 0;

            return (
              <div key={inspector._id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-md sm:p-5">
                <div className="flex items-start justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#002f34] shadow-xs">
                    <span className="text-xl font-black text-[#ffce32] tracking-tight">
                      {inspector.name?.charAt(0).toUpperCase() || inspector.email?.charAt(0).toUpperCase() || '?'}
                    </span>
                  </div>
                  <StatusBadge status={inspector.status} />
                </div>

                <div className="mt-4 space-y-2">
                  <h3 className="text-lg font-black text-[#002f34] tracking-tight">{inspector.name || 'Unknown'}</h3>
                  <div className="flex items-center gap-1.5 text-sm text-gray-500">
                    <Mail className="h-4 w-4 shrink-0" />
                    <span className="break-all">{inspector.email}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm text-gray-500">
                    <Phone className="h-4 w-4" />
                    <span>{inspector.phone || '—'}</span>
                  </div>
                </div>

                {/* Overall progress */}
                <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3 shadow-xs">
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">All inspections</p>
                      <p className="text-2xl font-black text-[#002f34] tracking-tight">{liveWorkload}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Completed</p>
                      <p className="flex items-center justify-end gap-1 text-sm font-bold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {completed} {hasProgress ? `· ${completionRate}%` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-gray-200">
                    {hasProgress
                      ? PROGRESS_STEPS.map((step) => {
                          const value = counts[step.key] || 0;
                          if (!value) return null;
                          return (
                            <span
                              key={step.key}
                              className={step.bar}
                              style={{ width: `${(value / counts.total) * 100}%` }}
                              title={`${step.label}: ${value}`}
                            />
                          );
                        })
                      : null}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {PROGRESS_STEPS.map((step) => (
                      <div key={step.key} className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-1.5 text-gray-500">
                          <span className={`h-2 w-2 shrink-0 rounded-full ${step.dot}`} />
                          <span className="truncate">{step.label}</span>
                        </span>
                        <span className="font-bold text-gray-800">{counts[step.key] || 0}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {!assignmentsLoaded ? (
                  <p className="mt-3 text-xs font-medium text-amber-700">
                    Detailed progress is unavailable right now. Showing the backend workload total.
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
