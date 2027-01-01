export default function EmployeeLoading() {
  return (
    <div className="space-y-6 sm:space-y-8" aria-busy="true" aria-live="polite">
      <div className="space-y-2.5">
        <div className="h-7 w-48 rounded-lg skeleton-shimmer" />
        <div className="h-4 w-80 max-w-[85vw] rounded-md skeleton-shimmer" />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-900/8 bg-white p-4 sm:p-5 space-y-3"
          >
            <div className="h-3 w-24 rounded skeleton-shimmer" />
            <div className="h-8 w-16 rounded-md skeleton-shimmer" />
            <div className="h-3 w-28 max-w-full rounded skeleton-shimmer" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-slate-900/8 bg-white p-5 space-y-4"
          >
            <div className="flex justify-between">
              <div className="h-5 w-24 rounded skeleton-shimmer" />
              <div className="h-4 w-20 rounded skeleton-shimmer" />
            </div>
            <div className="space-y-2">
              <div className="h-5 w-3/4 rounded-md skeleton-shimmer" />
              <div className="h-4 w-full rounded skeleton-shimmer" />
            </div>
            <div className="h-1.5 w-full rounded-full skeleton-shimmer" />
            <div className="flex justify-end pt-2">
              <div className="h-10 w-32 rounded-lg skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
