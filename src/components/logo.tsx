import { cn } from "@/lib/utils";

export function ToothMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-9 w-9", className)} aria-hidden>
      <defs>
        <linearGradient id="tg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2aeccf" />
          <stop offset="0.55" stopColor="#0fa394" />
          <stop offset="1" stopColor="#0d6962" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#tg)" />
      <path
        d="M16.5 12.5c-3.6 0-6 2.9-6 6.7 0 3.2 1.2 5.3 2 8 .9 3 1.2 8.3 3.6 8.3 2.6 0 2.4-6.4 4.4-6.4h7c2 0 1.8 6.4 4.4 6.4 2.4 0 2.7-5.3 3.6-8.3.8-2.7 2-4.8 2-8 0-3.8-2.4-6.7-6-6.7-2.8 0-4.3 1.6-7.5 1.6s-4.7-1.6-7.5-1.6Z"
        fill="#fff"
      />
      <circle cx="33.5" cy="16" r="2.6" fill="#ff7a6b" />
    </svg>
  );
}

export function Logo({ className, dark }: { className?: string; dark?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <ToothMark />
      <span className={cn("text-xl font-extrabold tracking-tight", dark ? "text-white" : "text-ink-950")}>
        Sinna<span className="text-coral-500">.</span>
      </span>
    </span>
  );
}
