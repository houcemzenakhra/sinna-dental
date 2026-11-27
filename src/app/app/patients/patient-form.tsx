"use client";

import { useRouter } from "next/navigation";
import { useServerAction } from "@/components/ui";
import { createPatient, updatePatient } from "./actions";

type P = {
  id?: string; firstName?: string; lastName?: string; sex?: string; birthDate?: string | null; phone?: string | null;
  email?: string | null; address?: string | null; city?: string | null; bloodGroup?: string | null;
  allergies?: string | null; conditions?: string | null; medications?: string | null; notes?: string | null; consentAt?: Date | null; preferredLang?: string;
};

export function PatientForm({ patient, showMedical, onDone }: { patient?: P; showMedical: boolean; onDone?: () => void }) {
  const router = useRouter();
  const { pending, exec } = useServerAction();
  const p = patient ?? {};
  return (
    <form
      action={(fd) =>
        exec(() => (p.id ? updatePatient(p.id, fd) : createPatient(fd)), {
          onDone: (r) => {
            if (!r.ok) return;
            if (!p.id && r.id) router.push(`/app/patients/${r.id}`);
            onDone?.();
          },
        })
      }
      className="space-y-6"
    >
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold text-ink-900">Identité</legend>
        <div><label className="label">Nom</label><input name="lastName" required maxLength={60} defaultValue={p.lastName} className="input" /></div>
        <div><label className="label">Prénom</label><input name="firstName" required maxLength={60} defaultValue={p.firstName} className="input" /></div>
        <div>
          <label className="label">Sexe</label>
          <select name="sex" defaultValue={p.sex ?? "F"} className="input"><option value="F">Femme</option><option value="M">Homme</option></select>
        </div>
        <div><label className="label">Date de naissance</label><input type="date" name="birthDate" defaultValue={p.birthDate ?? ""} className="input" /></div>
        <div><label className="label">Téléphone</label><input name="phone" inputMode="tel" defaultValue={p.phone ?? ""} placeholder="05 55 12 34 56" className="input" /></div>
        <div><label className="label">E-mail</label><input type="email" name="email" defaultValue={p.email ?? ""} className="input" /></div>
        <div><label className="label">Adresse</label><input name="address" defaultValue={p.address ?? ""} className="input" /></div>
        <div><label className="label">Commune</label><input name="city" defaultValue={p.city ?? ""} className="input" /></div>
        <div><label className="label">Langue des documents et SMS</label>
          <select name="preferredLang" defaultValue={p.preferredLang ?? "fr"} className="input"><option value="fr">Français</option><option value="ar">العربية (arabe)</option></select>
        </div>
      </fieldset>

      {showMedical && (
        <fieldset className="grid gap-4 rounded-2xl border border-coral-100 bg-coral-50/40 p-4 sm:grid-cols-2">
          <legend className="px-2 text-sm font-bold text-coral-700">Antécédents médicaux</legend>
          <div>
            <label className="label">Groupe sanguin</label>
            <select name="bloodGroup" defaultValue={p.bloodGroup ?? ""} className="input">
              <option value="">—</option>{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => <option key={g}>{g}</option>)}
            </select>
          </div>
          <div><label className="label">Allergies</label><input name="allergies" defaultValue={p.allergies ?? ""} placeholder="Pénicilline, latex…" className="input" /></div>
          <div><label className="label">Pathologies</label><input name="conditions" defaultValue={p.conditions ?? ""} placeholder="Diabète, HTA, grossesse…" className="input" /></div>
          <div><label className="label">Traitements en cours</label><input name="medications" defaultValue={p.medications ?? ""} placeholder="Anticoagulants…" className="input" /></div>
        </fieldset>
      )}

      <div><label className="label">Notes</label><textarea name="notes" rows={3} defaultValue={p.notes ?? ""} className="input" /></div>

      <label className="flex items-start gap-3 rounded-xl bg-brand-50/60 p-3 text-sm text-ink-700">
        <input type="checkbox" name="consent" defaultChecked={!!p.consentAt} className="mt-0.5 h-4 w-4 accent-brand-600" />
        Le patient consent au traitement de ses données personnelles et de santé (loi 18-07).
      </label>

      <div className="flex justify-end gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Enregistrement…" : p.id ? "Enregistrer" : "Créer le dossier"}</button>
      </div>
    </form>
  );
}
