import { Secret, TOTP } from "otpauth";

const make = (secret: string, label = "Sinna") =>
  new TOTP({ issuer: "Sinna", label, algorithm: "SHA1", digits: 6, period: 30, secret: Secret.fromBase32(secret) });

export const newTotpSecret = () => new Secret({ size: 20 }).base32;
export const totpUri = (secret: string, email: string) => make(secret, email).toString();

/** Accepts the current code and one period either side to absorb clock drift. */
export function verifyTotp(secret: string, code: string) {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return false;
  return make(secret).validate({ token: c, window: 1 }) !== null;
}
