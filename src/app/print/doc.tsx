import Link from "next/link";
import { ToothMark } from "@/components/logo";
import { DOC_T, type DocLang } from "@/lib/print-i18n";
import { PrintButton } from "./print-button";

type Clinic = { name: string; address: string | null; city: string | null; phone: string | null; email: string | null; nif: string | null };

export function PrintDoc({ clinic, title, subtitle, children, footer, lang = "fr", path }: {
  clinic: Clinic; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; lang?: DocLang; path?: string;
}) {
  const t = DOC_T[lang];
  const rtl = lang === "ar";
  return (
    <>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-end gap-2">
        {path && (
          <div className="glass flex gap-1 p-1 text-sm font-semibold">
            <Link href={`${path}?lang=fr`} className={`rounded-lg px-3 py-1.5 ${!rtl ? "bg-white text-brand-800 shadow" : "text-ink-500"}`}>Français</Link>
            <Link href={`${path}?lang=ar`} className={`rounded-lg px-3 py-1.5 font-arabic ${rtl ? "bg-white text-brand-800 shadow" : "text-ink-500"}`}>العربية</Link>
          </div>
        )}
        <PrintButton label={t.print} />
      </div>
      <article dir={rtl ? "rtl" : "ltr"} lang={lang}
        className={`mx-auto min-h-[270mm] max-w-[210mm] bg-white p-[14mm] text-[13px] text-ink-900 shadow-lift print:min-h-0 print:p-0 print:shadow-none ${rtl ? "font-arabic text-[14px]" : ""}`}>
        <header className="flex items-start justify-between border-b-2 border-brand-600 pb-4">
          <div className="flex items-center gap-3">
            <ToothMark className="h-12 w-12" />
            <div>
              <p className="font-sans text-lg font-extrabold text-brand-800">{clinic.name}</p>
              <p className="text-ink-600">{[clinic.address, clinic.city].filter(Boolean).join(rtl ? "، " : ", ")}</p>
              <p className="text-ink-600">{[clinic.phone && `${t.tel} ${clinic.phone}`, clinic.email].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <div className="text-end">
            <p className={`text-xl font-extrabold text-ink-900 ${rtl ? "" : "uppercase tracking-wide"}`}>{title}</p>
            {subtitle && <p className="text-ink-500">{subtitle}</p>}
          </div>
        </header>
        <div className="py-6">{children}</div>
        <footer className="mt-10 border-t border-ink-200 pt-3 text-[11px] text-ink-400">
          {footer}
          {clinic.nif && <p>{t.nif} : {clinic.nif}</p>}
          <p>{t.generated}</p>
        </footer>
      </article>
    </>
  );
}
