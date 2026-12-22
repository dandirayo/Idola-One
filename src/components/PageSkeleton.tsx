// Skeleton ringan untuk transisi rute lazy-loaded agar tata letak tidak melompat (CLS rendah).

export function PageSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-label="Memuat halaman" className="space-y-5">
      <div className="h-8 w-48 animate-pulse rounded-xl bg-line" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-card bg-surface shadow-card" />
        ))}
      </div>
      <div className="h-48 animate-pulse rounded-card bg-surface shadow-card" />
    </div>
  )
}
