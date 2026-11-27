/** Accepted upload types, recognised by their first bytes rather than the browser-supplied MIME type. */
export const MAX_UPLOAD = 4 * 1024 * 1024; // Vercel functions accept bodies up to 4.5 MB
export const ATTACHMENT_KINDS = { xray: "Radio", photo: "Photo", document: "Document" } as const;
export type AttachmentKind = keyof typeof ATTACHMENT_KINDS;

export function sniffMime(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | "application/pdf" | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "image/png";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  return null;
}

/** Keeps a readable name but strips path parts and characters that could break a Content-Disposition header. */
export function safeFilename(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "fichier";
  const clean = base.normalize("NFKD").replace(/[^\w.\- ]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
  return clean || "fichier";
}

/** FDI notation: quadrants 1-4 (permanent) and 5-8 (deciduous), teeth 1-8 / 1-5. */
export function isFdiTooth(n: number) {
  const q = Math.floor(n / 10), t = n % 10;
  if (q >= 1 && q <= 4) return t >= 1 && t <= 8;
  if (q >= 5 && q <= 8) return t >= 1 && t <= 5;
  return false;
}
