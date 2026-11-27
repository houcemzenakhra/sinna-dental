"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintButton({ label = "Imprimer" }: { label?: string }) {
  useEffect(() => { const t = setTimeout(() => window.print(), 900); return () => clearTimeout(t); }, []);
  return <button onClick={() => window.print()} className="btn-primary"><Printer className="h-4 w-4" /> {label}</button>;
}
