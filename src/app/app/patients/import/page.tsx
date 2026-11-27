import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { Importer } from "./importer";

export const metadata = { title: "Importer des patients" };

export default async function ImportPage() {
  await requirePage("patients.write");
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link href="/app/patients" className="btn-ghost -ml-3 h-8 text-ink-500"><ChevronLeft className="h-4 w-4" /> Patients</Link>
      <div>
        <h1 className="page-title">Importer des patients</h1>
        <p className="mt-1 text-sm text-ink-500">Depuis un fichier Excel (.xlsx) ou CSV exporté de votre ancien logiciel ou de votre registre. Le fichier est lu dans votre navigateur ; seules les lignes validées sont envoyées.</p>
      </div>
      <Importer />
    </div>
  );
}
