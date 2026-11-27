import Link from "next/link";
import { Logo } from "@/components/logo";

/** Shared backdrop for the public auth screens (2FA, forgot, reset, signup). */
export function AuthShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-mesh p-6">
      <div className="pointer-events-none absolute inset-0 grid-fade" />
      <div className="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 animate-blob rounded-full bg-mint-300/40 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 animate-blob rounded-full bg-coral-300/30 blur-3xl [animation-delay:-6s]" />
      <Link href="/" className="relative mb-8"><Logo /></Link>
      <div className={`relative w-full ${wide ? "max-w-xl" : "max-w-md"}`}>{children}</div>
    </main>
  );
}
