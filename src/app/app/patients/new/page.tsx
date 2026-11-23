import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { PatientForm } from "../patient-form";
import { FadeIn } from "@/components/ui";

export const metadata = { title: "Nouveau patient" };

export default async function NewPatient() {
  const u = await requirePage("patients.write");
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/app/patients" className="btn-ghost -ml-3 h-8 text-ink-500"><ChevronLeft className="h-4 w-4" /> Patients</Link>
      <h1 className="page-title">Nouveau patient</h1>
      <FadeIn className="glass-strong p-6"><PatientForm showMedical={can(u.role, "medical.read")} /></FadeIn>
    </div>
  );
}
