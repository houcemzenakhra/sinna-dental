"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRef } from "react";
import { useServerAction } from "@/components/ui";
import { addExpense, deleteExpense } from "./actions";

const CATS = ["Loyer", "Salaires", "Charges", "Fournitures", "Laboratoire", "Équipement", "Impôts", "Autre"];

export function ExpenseForm() {
  const { exec, pending } = useServerAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]"
      action={(fd) => exec(() => addExpense({
        label: String(fd.get("label")), category: String(fd.get("category")) as never, amount: Number(fd.get("amount")), spentOn: String(fd.get("spentOn")),
      }), { onDone: (r) => r.ok && ref.current?.reset() })}>
      <input name="label" required className="input" placeholder="Libellé (ex. Facture Sonelgaz)" />
      <select name="category" className="input">{CATS.map((c) => <option key={c}>{c}</option>)}</select>
      <input name="amount" type="number" min={1} required className="input" placeholder="Montant DA" />
      <input name="spentOn" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="input" />
      <button className="btn-accent" disabled={pending}><Plus className="h-4 w-4" /> Ajouter</button>
    </form>
  );
}

export function DeleteExpense({ id }: { id: string }) {
  const { exec, pending } = useServerAction();
  return (
    <button disabled={pending} onClick={() => confirm("Supprimer cette dépense ?") && exec(() => deleteExpense(id))} className="text-ink-300 hover:text-coral-600" aria-label="Supprimer">
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
