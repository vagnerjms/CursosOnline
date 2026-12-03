export default function Loading() {
  return (
    <div
      className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8"
      role="status"
      aria-live="polite"
      aria-label="Carregando conteúdo"
    >
      <div className="animate-pulse space-y-8">
        <div className="border-b border-border-warm pb-6 space-y-3">
          <div className="h-3 w-36 rounded bg-border-warm/80" />
          <div className="h-9 w-72 max-w-full rounded bg-border-warm/80" />
          <div className="h-4 w-96 max-w-full rounded bg-border-warm/60" />
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="academic-card rounded-xl p-6 space-y-4"
            >
              <div className="h-36 rounded-lg bg-border-warm/60" />
              <div className="h-5 w-3/4 rounded bg-border-warm/80" />
              <div className="h-4 w-full rounded bg-border-warm/60" />
              <div className="h-4 w-2/3 rounded bg-border-warm/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
