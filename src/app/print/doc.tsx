import { ToothMark } from "@/components/logo";
import { PrintButton } from "./print-button";

type Clinic = { name: string; address: string | null; city: string | null; phone: string | null; email: string | null; nif: string | null };

export function PrintDoc({ clinic, title, subtitle, children, footer }: {
  clinic: Clinic; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode;
}) {
  return (
    <>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] justify-end"><PrintButton /></div>
      <article className="mx-auto min-h-[270mm] max-w-[210mm] bg-white p-[14mm] text-[13px] text-ink-900 shadow-lift print:min-h-0 print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-brand-600 pb-4">
          <div className="flex items-center gap-3">
            <ToothMark className="h-12 w-12" />
            <div>
              <p className="text-lg font-extrabold text-brand-800">{clinic.name}</p>
              <p className="text-ink-600">{[clinic.address, clinic.city].filter(Boolean).join(", ")}</p>
              <p className="text-ink-600">{[clinic.phone && `Tél. ${clinic.phone}`, clinic.email].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xl font-extrabold uppercase tracking-wide text-ink-900">{title}</p>
            {subtitle && <p className="text-ink-500">{subtitle}</p>}
          </div>
        </header>
        <div className="py-6">{children}</div>
        <footer className="mt-10 border-t border-ink-200 pt-3 text-[11px] text-ink-400">
          {footer}
          {clinic.nif && <p>NIF : {clinic.nif}</p>}
          <p>Document généré par Sinna.</p>
        </footer>
      </article>
    </>
  );
}
