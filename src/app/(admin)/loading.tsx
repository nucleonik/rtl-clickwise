export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-lg bg-slate-200" />
          <div className="h-4 w-96 max-w-full rounded bg-slate-200/80" />
        </div>
        <div className="hidden sm:flex gap-2">
          <div className="h-9 w-32 rounded-lg bg-slate-200" />
          <div className="h-9 w-36 rounded-lg bg-slate-200" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-slate-200 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-8 w-16 rounded bg-slate-200" />
            <div className="mt-3 h-3 w-28 rounded bg-slate-100" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="h-5 w-48 rounded bg-slate-200 mb-6" />
        <div className="space-y-4">
          <div className="h-14 w-full rounded-xl bg-slate-100" />
          <div className="h-14 w-full rounded-xl bg-slate-100" />
          <div className="h-14 w-full rounded-xl bg-slate-100" />
        </div>
      </div>
    </div>
  );
}
