import { NextResponse, type NextRequest } from "next/server";
import { ForbiddenError, SubscriptionError, requirePermission } from "@/lib/auth/session";
import { getPatient } from "@/lib/queries";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";
import { ATTACHMENT_KINDS, MAX_UPLOAD, isFdiTooth, safeFilename, sniffMime } from "@/lib/files";

const err = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // Route handlers are not covered by the server-action origin check, so do it here (CSRF).
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return err(403, "Origine refusée");

  let u;
  try { u = await requirePermission("imaging.write"); }
  catch (e) {
    if (e instanceof ForbiddenError) return err(403, "Votre rôle ne permet pas d'ajouter des fichiers.");
    if (e instanceof SubscriptionError) return err(402, e.message);
    return err(401, "Session expirée, veuillez vous reconnecter.");
  }
  const { id } = await params;
  const p = await getPatient(u.clinicId, id);
  if (!p) return err(404, "Patient introuvable");

  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_UPLOAD + 64 * 1024) return err(413, "Fichier trop lourd (4 Mo maximum).");
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return err(400, "Aucun fichier reçu");
  if (file.size > MAX_UPLOAD) return err(413, "Fichier trop lourd (4 Mo maximum).");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime) return err(415, "Format non accepté : JPG, PNG, WebP ou PDF uniquement.");
  const kindRaw = String(form?.get("kind") ?? "photo");
  const kind = kindRaw in ATTACHMENT_KINDS ? kindRaw : "photo";
  const toothN = Number(form?.get("tooth") || 0);
  const tooth = toothN && isFdiTooth(toothN) ? toothN : null;
  const note = String(form?.get("note") ?? "").trim().slice(0, 200) || null;

  const [row] = await db.insert(s.attachments).values({
    clinicId: u.clinicId, patientId: p.id, kind, tooth, filename: safeFilename(file.name), mime, size: bytes.length,
    data: Buffer.from(bytes), note, createdBy: u.id,
  }).returning({ id: s.attachments.id });
  await audit({ clinicId: u.clinicId, userId: u.id, action: "attachment.upload", entity: "patient", entityId: p.id, details: `${kind} ${file.name}`.slice(0, 120) });
  return NextResponse.json({ ok: true, id: row.id });
}
