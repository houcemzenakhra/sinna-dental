import Link from "next/link";
import { ToothMark } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-mesh p-6 text-center">
      <div>
        <ToothMark className="mx-auto h-16 w-16 animate-floaty" />
        <h1 className="mt-6 text-5xl font-extrabold text-ink-950">404</h1>
        <p className="mt-2 text-ink-600">Cette page n&apos;existe pas ou vous n&apos;y avez pas accès.</p>
        <Link href="/app" className="btn-primary mt-6">Retour à l&apos;application</Link>
      </div>
    </main>
  );
}
