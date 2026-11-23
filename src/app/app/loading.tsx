export default function Loading() {
  return (
    <div className="space-y-4">
      <div className="h-9 w-56 animate-pulse rounded-xl bg-ink-100" />
      <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="relative h-32 overflow-hidden rounded-2xl bg-white"><div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-mint-50 to-transparent" /></div>)}</div>
      <div className="relative h-80 overflow-hidden rounded-2xl bg-white"><div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-mint-50 to-transparent" /></div>
    </div>
  );
}
