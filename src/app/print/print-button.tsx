"use client";
import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintButton() {
  useEffect(() => { const t = setTimeout(() => window.print(), 600); return () => clearTimeout(t); }, []);
  return <button onClick={() => window.print()} className="btn-primary"><Printer className="h-4 w-4" /> Imprimer</button>;
}
