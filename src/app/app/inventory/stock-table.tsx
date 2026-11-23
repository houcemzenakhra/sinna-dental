"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Minus, Plus, PackagePlus, AlertTriangle } from "lucide-react";
import { Modal, useServerAction } from "@/components/ui";
import { cn, formatDA } from "@/lib/utils";
import type { schema } from "@/lib/db/schema-types";
import { addItem, adjustStock } from "./actions";

export function StockTable({ items, canWrite }: { items: schema["inventory"][]; canWrite: boolean }) {
  const { exec, pending } = useServerAction();
  const [open, setOpen] = useState(false);
  const low = items.filter((i) => i.quantity <= i.minQuantity);
  const value = items.reduce((a, i) => a + i.quantity * i.unitPrice, 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><h1 className="page-title">Stock</h1><p className="mt-1 text-sm text-ink-500">{items.length} articles · valeur {formatDA(value)}</p></div>
        {canWrite && <button onClick={() => setOpen(true)} className="btn-primary"><PackagePlus className="h-4 w-4" /> Nouvel article</button>}
      </div>
      {low.length > 0 && (
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3 rounded-2xl border border-coral-200 bg-coral-50 px-4 py-3 text-sm text-coral-800">
          <AlertTriangle className="h-5 w-5 text-coral-500" /> {low.length} article{low.length > 1 ? "s" : ""} sous le seuil : {low.map((i) => i.name).join(", ")}.
        </motion.div>
      )}
      <div className="card overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>Article</th><th>Catégorie</th><th>Fournisseur</th><th className="w-64">Niveau</th><th className="text-right">Prix unitaire</th>{canWrite && <th className="text-right">Ajuster</th>}</tr></thead>
          <tbody>
            {items.map((i, idx) => {
              const pct = Math.min(100, (i.quantity / Math.max(1, i.minQuantity * 2)) * 100);
              const isLow = i.quantity <= i.minQuantity;
              return (
                <tr key={i.id}>
                  <td><p className="font-semibold text-ink-900">{i.name}</p><p className="text-xs text-ink-400">{i.unit}</p></td>
                  <td><span className="chip bg-ink-100 text-ink-600">{i.category}</span></td>
                  <td className="text-ink-500">{i.supplier ?? "—"}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, delay: idx * 0.03 }}
                          className={cn("h-full rounded-full", isLow ? "bg-gradient-to-r from-coral-400 to-coral-600" : "bg-gradient-to-r from-mint-400 to-brand-600")} />
                      </div>
                      <span className={cn("w-16 text-right text-sm font-bold tabular-nums", isLow ? "text-coral-600" : "text-ink-800")}>{i.quantity}<span className="font-normal text-ink-400">/{i.minQuantity}</span></span>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{formatDA(i.unitPrice)}</td>
                  {canWrite && (
                    <td className="text-right">
                      <div className="inline-flex gap-1">
                        <button disabled={pending} onClick={() => exec(() => adjustStock(i.id, -1))} className="btn-outline h-8 w-8 p-0" aria-label="Retirer un"><Minus className="h-3.5 w-3.5" /></button>
                        <button disabled={pending} onClick={() => exec(() => adjustStock(i.id, 1))} className="btn-outline h-8 w-8 p-0" aria-label="Ajouter un"><Plus className="h-3.5 w-3.5" /></button>
                        <button disabled={pending} onClick={() => exec(() => adjustStock(i.id, 10))} className="btn-outline h-8 px-2 text-xs">+10</button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvel article">
        <form className="grid grid-cols-2 gap-3" action={(fd) => exec(() => addItem({
          name: String(fd.get("name")), category: String(fd.get("category")), unit: String(fd.get("unit")), quantity: Number(fd.get("quantity")),
          minQuantity: Number(fd.get("minQuantity")), unitPrice: Number(fd.get("unitPrice")), supplier: String(fd.get("supplier") ?? ""),
        }), { onDone: (r) => r.ok && setOpen(false) })}>
          <div className="col-span-2"><label className="label">Nom</label><input name="name" required className="input" /></div>
          <div><label className="label">Catégorie</label><input name="category" required list="cats" className="input" />
            <datalist id="cats">{["Hygiène", "Anesthésie", "Soins conservateurs", "Endodontie", "Prothèse", "Stérilisation", "Prévention"].map((c) => <option key={c} value={c} />)}</datalist></div>
          <div><label className="label">Unité</label><input name="unit" required defaultValue="boîte" className="input" /></div>
          <div><label className="label">Quantité</label><input name="quantity" type="number" min={0} defaultValue={0} className="input" /></div>
          <div><label className="label">Seuil d&apos;alerte</label><input name="minQuantity" type="number" min={0} defaultValue={5} className="input" /></div>
          <div><label className="label">Prix unitaire (DA)</label><input name="unitPrice" type="number" min={0} defaultValue={0} className="input" /></div>
          <div><label className="label">Fournisseur</label><input name="supplier" className="input" /></div>
          <button className="btn-primary col-span-2" disabled={pending}>Ajouter</button>
        </form>
      </Modal>
    </div>
  );
}
