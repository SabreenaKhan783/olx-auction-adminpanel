import Link from 'next/link';

export default function StatCard({ label, value, icon: Icon, href, hint }) {
  return (
    <Link
      href={href || '#'}
      className="group flex min-w-0 flex-col gap-1 rounded-2xl border border-gray-200 bg-white p-3 shadow-xs transition hover:border-[#002f34] hover:shadow-md sm:p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-[11px] font-bold uppercase tracking-wide text-gray-500 sm:text-xs sm:tracking-wider">{label}</p>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-[#002f34]" size={16} />}
      </div>
      <p className="break-words text-lg font-black text-[#002f34] tracking-tight sm:text-xl lg:text-2xl">{value}</p>
      {hint && <p className="text-[11px] leading-snug text-gray-400 sm:text-xs">{hint}</p>}
    </Link>
  );
}
