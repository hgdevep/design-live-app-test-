function SkeletonBlock({ className = '' }: { className?: string }) {
  return <span aria-hidden className={`block animate-pulse rounded-xl bg-neutral ${className}`} />
}

export function DesignsSkeleton() {
  return (
    <main className="min-h-screen bg-paper px-4 py-5 text-ink sm:px-8 sm:py-8" aria-label="Cargando diseños" role="status">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center gap-4">
          <SkeletonBlock className="h-12 w-12" />
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-28" />
            <SkeletonBlock className="h-7 w-36" />
          </div>
        </header>
        <SkeletonBlock className="mt-6 h-5 w-full max-w-xl" />
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="overflow-hidden rounded-2xl border border-border">
              <SkeletonBlock className="aspect-[4/3] rounded-none" />
              <div className="space-y-3 p-4">
                <SkeletonBlock className="h-3 w-20" />
                <SkeletonBlock className="h-5 w-36" />
                <SkeletonBlock className="h-6 w-28 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}
