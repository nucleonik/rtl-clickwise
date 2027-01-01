export default function AdminLoading() {
  return (
    <div className="space-y-6 sm:space-y-8" aria-busy="true" aria-live="polite">
      {/* Header shimmer */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <div className="h-7 w-64 max-w-[80vw] rounded-lg skeleton-shimmer" />
          <div className="h-4 w-96 max-w-[90vw] rounded-md skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2">
          <div className="h-10 sm:w-28 rounded-lg skeleton-shimmer" />
          <div className="h-10 sm:w-32 rounded-lg skeleton-shimmer" />
        </div>
      </div>

      {/* KPI strip shimmer */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        <div className="col-span-2 rounded-xl border border-slate-900/8 bg-white p-5 space-y-3">
          <div className="flex justify-between">
            <div className="h-3 w-36 rounded skeleton-shimmer" />
            <div className="h-3 w-16 rounded skeleton-shimmer" />
          </div>
          <div className="h-8 w-24 rounded-md skeleton-shimmer" />
          <div className="h-1.5 w-full rounded-full skeleton-shimmer" />
          <div className="h-3 w-48 max-w-full rounded skeleton-shimmer" />
        </div>

        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 space-y-3"
          >
            <div className="h-3 w-20 rounded skeleton-shimmer" />
            <div className="h-8 w-16 rounded-md skeleton-shimmer" />
            <div className="h-3 w-24 max-w-full rounded skeleton-shimmer" />
          </div>
        ))}
      </div>

      {/* Main panel shimmer */}
      <div className="rounded-xl border border-slate-900/8 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 rounded-md skeleton-shimmer" />
          <div className="h-4 w-20 rounded skeleton-shimmer" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center justify-between gap-4 rounded-lg border border-slate-900/6 bg-[#f5f7fa]/60 p-3.5"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-44 max-w-[65%] rounded skeleton-shimmer" />
                <div className="h-3 w-64 max-w-[85%] rounded skeleton-shimmer" />
              </div>
              <div className="h-7 w-20 shrink-0 rounded-md skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
