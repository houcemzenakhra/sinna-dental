import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { TOTP, Secret } from "otpauth";
import { passwordSchema } from "@/lib/password";
import { newTotpSecret, totpUri, verifyTotp } from "@/lib/totp";
import { isFdiTooth, safeFilename, sniffMime } from "@/lib/files";
import { verifyChargilySignature } from "@/lib/chargily";

describe("password policy", () => {
  it("accepts 10+ chars with a letter and a digit", () => expect(passwordSchema.safeParse("Cabinet2026").success).toBe(true));
  it.each(["short1", "onlyletters!!", "1234567890123"])("rejects %s", (p) => expect(passwordSchema.safeParse(p).success).toBe(false));
});

describe("TOTP", () => {
  const secret = newTotpSecret();
  const gen = (offset = 0) => new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30 }).generate({ timestamp: Date.now() + offset * 1000 });
  it("accepts the current code and tolerates 30 s of drift", () => {
    expect(verifyTotp(secret, gen())).toBe(true);
    expect(verifyTotp(secret, gen(-30))).toBe(true);
  });
  it("rejects old, malformed or foreign codes", () => {
    expect(verifyTotp(secret, gen(-120))).toBe(false);
    expect(verifyTotp(secret, "12345")).toBe(false);
    expect(verifyTotp(secret, "abcdef")).toBe(false);
    expect(verifyTotp(newTotpSecret(), gen())).toBe(false);
  });
  it("builds an otpauth URI with the issuer", () => expect(totpUri(secret, "a@b.dz")).toMatch(/^otpauth:\/\/totp\/Sinna:a%40b\.dz\?.*issuer=Sinna/));
});

describe("upload checks", () => {
  const b = (...x: number[]) => new Uint8Array([...x, ...new Array(16).fill(0)]);
  it("recognises files by magic bytes", () => {
    expect(sniffMime(b(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffMime(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffMime(b(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe("image/webp");
    expect(sniffMime(b(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe("application/pdf");
  });
  it("rejects HTML or scripts renamed as images", () => {
    expect(sniffMime(new TextEncoder().encode("<svg onload=alert(1)></svg>"))).toBeNull();
    expect(sniffMime(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
  it("cleans file names", () => {
    expect(safeFilename("../../etc/passwd")).toBe("passwd");
    expect(safeFilename('radio "36".jpg')).toBe("radio 36.jpg");
    expect(safeFilename("")).toBe("fichier");
  });
  it("validates FDI tooth numbers", () => {
    expect([11, 18, 36, 48, 55, 85].every(isFdiTooth)).toBe(true);
    expect([10, 19, 49, 56, 90, 0].some(isFdiTooth)).toBe(false);
  });
});

describe("Chargily webhook signature", () => {
  const body = '{"type":"checkout.paid","data":{"id":"x"}}';
  const sig = createHmac("sha256", "sk_test").update(body).digest("hex");
  it("accepts the HMAC of the raw body", () => expect(verifyChargilySignature(body, sig, "sk_test")).toBe(true));
  it("rejects a tampered body, a wrong key or a missing header", () => {
    expect(verifyChargilySignature(body.replace("x", "y"), sig, "sk_test")).toBe(false);
    expect(verifyChargilySignature(body, sig, "other")).toBe(false);
    expect(verifyChargilySignature(body, null, "sk_test")).toBe(false);
    expect(verifyChargilySignature(body, "zz", "sk_test")).toBe(false);
  });
});
