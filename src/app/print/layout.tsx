import { requireUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className="min-h-screen bg-ink-100 py-8 print:bg-white print:py-0">{children}</div>;
}
