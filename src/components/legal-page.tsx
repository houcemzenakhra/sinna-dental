import Link from "next/link";
import { Logo } from "@/components/logo";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-mesh px-6 py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/"><Logo /></Link>
        <article className="glass-strong mt-8 space-y-4 p-8 text-sm leading-relaxed text-ink-700 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink-950 [&_li]:ml-5 [&_li]:list-disc">
          <h1 className="text-3xl font-extrabold text-ink-950">{title}</h1>
          <p className="text-xs text-ink-400">Dernière mise à jour : {updated} · Modèle à faire valider par un juriste avant la commercialisation.</p>
          {children}
        </article>
      </div>
    </main>
  );
}
