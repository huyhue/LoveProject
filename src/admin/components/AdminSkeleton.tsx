export function AdminKpiSkeletonGrid({ count = 8 }: { readonly count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="glass-card animate-pulse rounded-card border border-white/10 p-4"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded bg-white/10" />
            <div className="h-7 w-7 rounded-lg bg-white/10" />
          </div>
          <div className="mt-3 h-7 w-16 rounded bg-white/15" />
          <div className="mt-2 h-2.5 w-20 rounded bg-white/5" />
        </div>
      ))}
    </div>
  );
}

export function AdminTableSkeleton({
  rows = 5,
  cols = 4,
}: {
  readonly rows?: number;
  readonly cols?: number;
}) {
  return (
    <div className="glass-card overflow-hidden rounded-card border border-white/10">
      <div className="border-b border-white/10 bg-white/5 px-4 py-3">
        <div className="h-3.5 w-40 animate-pulse rounded bg-white/10" />
      </div>
      <div className="divide-y divide-white/10">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div key={rIdx} className="flex items-center gap-4 px-4 py-3.5">
            {Array.from({ length: cols }).map((__, cIdx) => (
              <div
                key={cIdx}
                className="h-3 flex-1 animate-pulse rounded bg-white/10"
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
