import type { PublicKey } from "../types";

export interface FingerprintQrPayload {
  user_id: number;
  key_id: number;
  key_version: number;
  fingerprint_sha256: string;
}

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

export function parseFingerprintQr(value: string): FingerprintQrPayload {
  const parts = value.trim().split(":");
  const ids = parts.slice(3, 6).map(Number);
  if (
    parts.length !== 7 ||
    parts[0] !== "securevault" ||
    parts[1] !== "key-fingerprint" ||
    parts[2] !== "v1" ||
    ids.length !== 3 ||
    ids.some((id) => !Number.isSafeInteger(id) || id < 1) ||
    !/^\d+$/.test(parts[3]) ||
    !/^\d+$/.test(parts[4]) ||
    !/^\d+$/.test(parts[5]) ||
    !/^[\da-f]{64}$/i.test(parts[6])
  ) {
    throw new Error("Mã QR không phải mã xác minh khóa SecureVault hợp lệ.");
  }
  return {
    user_id: ids[0],
    key_id: ids[1],
    key_version: ids[2],
    fingerprint_sha256: parts[6].toLowerCase(),
  };
}
