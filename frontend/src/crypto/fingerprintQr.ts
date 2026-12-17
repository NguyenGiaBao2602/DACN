import type { PublicKey } from "../types";

export function createFingerprintQr(key: PublicKey) {
  return [
    "securevault",
    "key-fingerprint",
    "v1",
    key.user_id,
    key.id,
    key.key_version,
    key.fingerprint_sha256.toLowerCase(),
  ].join(":");
}
