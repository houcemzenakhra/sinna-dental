import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const u = await getSession();
  if (!u) return new NextResponse("Non authentifié", { status: 401 });
  if (!can(u.role, "clinical.read")) return new NextResponse("Accès refusé", { status: 403 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Introuvable", { status: 404 });
  const [f] = await db.select().from(s.attachments).where(and(eq(s.attachments.id, id), eq(s.attachments.clinicId, u.clinicId))).limit(1);
  if (!f) return new NextResponse("Introuvable", { status: 404 });
  if (req.nextUrl.searchParams.get("download")) {
    await audit({ clinicId: u.clinicId, userId: u.id, action: "attachment.download", entity: "patient", entityId: f.patientId, details: f.filename });
  }
  // PDFs are always downloaded: the sandbox CSP below would stop the browser's PDF viewer anyway.
  const disp = req.nextUrl.searchParams.get("download") || f.mime === "application/pdf" ? "attachment" : "inline";
  return new NextResponse(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(f.size),
      "Content-Disposition": `${disp}; filename="${f.filename.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
      // A served PDF must not be able to run scripts against the app's origin.
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
