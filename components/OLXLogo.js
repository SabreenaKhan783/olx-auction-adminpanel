export default function OLXLogo({ size = 'default' }) {
  const isLarge = size === 'large';

  return (
    <div className="flex items-center gap-1.5 select-none">
      <div className="flex items-center tracking-tighter font-black font-sans">
        {/* O */}
        <span className={`${isLarge ? 'text-4xl' : 'text-3xl'} font-extrabold text-[#002f34] transition group-hover:scale-105`}>
          O
        </span>
        {/* L */}
        <span className={`${isLarge ? 'text-4xl' : 'text-3xl'} font-extrabold text-[#ffce32] -ml-0.5 transition group-hover:scale-105`}>
          L
        </span>
        {/* X */}
        <span className={`${isLarge ? 'text-4xl' : 'text-3xl'} font-extrabold text-[#002f34] -ml-0.5 transition group-hover:scale-105`}>
          X
        </span>
      </div>

      <div className="flex flex-col">
        <span className="rounded bg-[#ffce32] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-[#002f34] shadow-sm">
          AUCTION
        </span>
      </div>
    </div>
  );
}
