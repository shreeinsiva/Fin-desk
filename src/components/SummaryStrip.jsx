export default function SummaryStrip({
  metrics,
  loading = false,
  testId,
}) {
  return (
    <section
      aria-label="Summary metrics"
      data-testid={testId}
      className="mb-4 rounded-xl border border-[#e4e4df] bg-white grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80 overflow-hidden"
    >
      {metrics.map((metric) => (
        <div key={metric.label} className="px-4 sm:px-5 py-3.5">
          <p className="text-xs font-medium text-stone-500">{metric.label}</p>
          {loading ? (
            <div className="mt-1.5 h-6 w-24 rounded bg-stone-200/80 animate-pulse" />
          ) : (
            <p className="mt-1 font-mono text-lg sm:text-xl font-semibold tracking-tight text-stone-950 tabular-nums">
              {metric.value}
            </p>
          )}
          {metric.hint && (
            <p className="mt-0.5 text-xs text-stone-500 truncate">{metric.hint}</p>
          )}
        </div>
      ))}
    </section>
  );
}
