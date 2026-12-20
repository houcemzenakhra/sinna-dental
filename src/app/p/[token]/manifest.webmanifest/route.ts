import { NextResponse } from "next/server";
import { validToken } from "@/lib/portal";

/** Per-link manifest so "Add to home screen" reopens this patient's own space. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!validToken(token)) return new NextResponse("not found", { status: 404 });
  return NextResponse.json({
    name: "Mon espace dentaire", short_name: "Mes soins", start_url: `/p/${token}`, scope: `/p/${token}`, display: "standalone",
    background_color: "#f4fbfa", theme_color: "#0a8379", lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any maskable" }],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "private, max-age=3600" } });
}
