export default function Skeleton({ label = 'Loading...', lines = 3 }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white p-8 shadow-md">
      <div className="h-5 w-24 animate-pulse rounded-lg bg-gray-200" />
      <div className="mt-4 flex flex-col items-center gap-2">
        <div className="h-7 w-36 animate-pulse rounded-lg bg-gray-100" />
        {Array.from({ length: lines }).map((_, i) => (
          <div key={i} className="h-3 w-full max-w-[240px] animate-pulse rounded-lg bg-gray-100" />
        ))}
      </div>
    </div>
  );
}
