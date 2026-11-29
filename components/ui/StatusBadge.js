export default function StatusBadge({ status }) {
  const variants = {
    pending: 'border-amber-200 bg-amber-50 text-amber-800',
    assigned: 'border-blue-200 bg-blue-50 text-blue-800',
    in_progress: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    rejected: 'border-red-200 bg-red-50 text-red-800',
    requires_reinspection: 'border-orange-200 bg-orange-50 text-orange-800',
    completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    failed: 'border-red-200 bg-red-50 text-red-800',
    cancelled: 'border-gray-200 bg-gray-100 text-gray-700',
    unpaid: 'border-amber-200 bg-amber-50 text-amber-800',
    paid: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    sold: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    unsold: 'border-gray-200 bg-gray-100 text-gray-700',
    active: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    archived: 'border-gray-200 bg-gray-100 text-gray-600',
    verified: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };

  const cls = variants[status] || 'border-gray-200 bg-gray-50 text-gray-700';

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}
