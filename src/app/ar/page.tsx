import type { Metadata } from "next";
import { Landing } from "../landing";
import { LandingJsonLd } from "@/components/landing/seo";

export const metadata: Metadata = {
  title: { absolute: "سِنّة — برنامج تسيير عيادات طب الأسنان في الجزائر" },
  description: "المواعيد، ملف المريض، مخطط الأسنان، المدفوعات بالدينار، تذكيرات ومساعد واتساب، فضاء المريض واتفاقيات CNAS. 30 يوماً تجربة مجانية.",
  alternates: { canonical: "/ar", languages: { fr: "/", ar: "/ar" } },
  openGraph: { title: "سِنّة — عيادة تسير بسلاسة", description: "برنامج تسيير عيادات طب الأسنان المصمم للجزائر.", locale: "ar_DZ", type: "website" },
};

export default function HomeAr() {
  return <><LandingJsonLd lang="ar" /><Landing lang="ar" /></>;
}
