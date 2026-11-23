"use client";

import { AlertTriangle } from "lucide-react";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-coral-100 text-coral-600"><AlertTriangle className="h-8 w-8" /></span>
      <h1 className="mt-5 text-2xl font-bold text-ink-950">Un problème est survenu</h1>
      <p className="mt-2 text-ink-600">Vérifiez votre connexion puis réessayez. Aucune donnée n&apos;a été perdue.</p>
      <button onClick={reset} className="btn-primary mt-6">Réessayer</button>
    </div>
  );
}
