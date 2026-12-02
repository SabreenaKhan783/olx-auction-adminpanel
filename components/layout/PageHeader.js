
export default function PageHeader({ title, description, actions }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-lg font-black text-[#002f34] tracking-tight sm:text-xl">{title}</h1>
      {description && <p className="max-w-3xl text-sm font-medium text-gray-500">{description}</p>}
      {actions && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {Array.isArray(actions) ? actions.map((a, i) => <div key={i}>{a}</div>) : actions}
        </div>
      )}
    </div>
  );
}
