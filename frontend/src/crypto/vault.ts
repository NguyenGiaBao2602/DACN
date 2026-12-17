import forge from "node-forge";
import type {
  PublicKey,
  VaultPackage,
  VaultDecryptPackage,
  Grant,
  Benchmark,
} from "../types";
const enc = new TextEncoder(),
  dec = new TextDecoder();
const subtle = () => {
  if (!crypto.subtle) throw new Error("Web Crypto cần HTTPS hoặc localhost.");
  return crypto.subtle;
};
export const b64 = (a: ArrayBuffer | Uint8Array) => {
  const u = new Uint8Array(
    a instanceof Uint8Array
      ? a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)
      : a,
  );
  let s = "";
  for (let i = 0; i < u.length; i += 8192)
    s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
export const unb64 = (s: string) =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const buf = (u: Uint8Array): ArrayBuffer => u.slice().buffer as ArrayBuffer;
const join = (...arrays: Uint8Array[]) => {
  const out = new Uint8Array(arrays.reduce((n, a) => n + a.length, 0));
  let o = 0;
  for (const a of arrays) {
    out.set(a, o);
    o += a.length;
  }
  return out;
};
export const sha = async (data: Uint8Array | ArrayBuffer) =>
  Array.from(
    new Uint8Array(
      await subtle().digest(
        "SHA-256",
        data instanceof Uint8Array ? buf(data) : data,
      ),
    ),
  )
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("");
const pem = (label: string, data: ArrayBuffer) =>
  `-----BEGIN ${label}-----\n${b64(data)
    .match(/.{1,64}/g)!
    .join("\n")}\n-----END ${label}-----\n`;
const pemData = (s: string) => unb64(s.replace(/-----[^-]+-----|\s/g, ""));
export const canonicalAAD = (
  p: Pick<
    VaultPackage,
    | "file_id"
    | "package_version"
    | "original_filename"
    | "mime_type"
    | "original_size"
  >,
) =>
  JSON.stringify({
    file_id: p.file_id,
    package_version: p.package_version,
    original_filename: p.original_filename,
    mime_type: p.mime_type,
    original_size: p.original_size,
  });
export async function importPublic(p: string) {
  return subtle().importKey(
    "spki",
    buf(pemData(p)),
    { name: "RSA-OAEP", hash: "SHA-256" },
    true,
    ["encrypt"],
  );
}
export async function publicFingerprint(p: string) {
  return sha(pemData(p));
}
export interface LocalKey {
  privateKey: CryptoKey;
  fingerprint: string;
  publicPEM: string;
}

// Only ASN.1 encoding uses forge. All key generation, PBKDF2 and ciphers use native Web Crypto.
const asn = forge.asn1,
  U = asn.Class.UNIVERSAL,
  T = asn.Type;
const node = (
  type: number,
  value: string | forge.asn1.Asn1[],
  constructed = false,
) => asn.create(U, type, constructed, value);
const seq = (value: forge.asn1.Asn1[]) => node(T.SEQUENCE, value, true);
const oid = (value: string) => node(T.OID, asn.oidToDer(value).getBytes());
const oct = (value: Uint8Array) =>
  node(T.OCTETSTRING, forge.util.decode64(b64(value)));
const integer = (value: number) =>
  node(T.INTEGER, asn.integerToDer(value).getBytes());
const children = (n: forge.asn1.Asn1) => {
  if (!Array.isArray(n.value)) throw new Error("PKCS8 không hợp lệ.");
  return n.value;
};
const str = (n: forge.asn1.Asn1) => {
  if (typeof n.value !== "string") throw new Error("PKCS8 không hợp lệ.");
  return n.value;
};
const oidValue = (n: forge.asn1.Asn1) => asn.derToOid(str(n));
async function derive(
  pass: string,
  salt: Uint8Array,
  iterations: number,
  hash = "SHA-256",
) {
  const material = await subtle().importKey(
    "raw",
    enc.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle().deriveKey(
    { name: "PBKDF2", salt: buf(salt), iterations, hash },
    material,
    { name: "AES-CBC", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function exportEncryptedPrivate(
  privateKey: CryptoKey,
  pass: string,
) {
  if (pass.length < 12)
    throw new Error("Mật khẩu bảo vệ khóa cần ít nhất 12 ký tự.");
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(16));
  const key = await derive(pass, salt, 600000),
    raw = await subtle().exportKey("pkcs8", privateKey);
  const encrypted = await subtle().encrypt({ name: "AES-CBC", iv }, key, raw);
  new Uint8Array(raw).fill(0);
  const prf = seq([oid("1.2.840.113549.2.9"), node(T.NULL, "")]);
  const kdf = seq([
    oid("1.2.840.113549.1.5.12"),
    seq([oct(salt), integer(600000), prf]),
  ]);
  const cipher = seq([oid("2.16.840.1.101.3.4.1.42"), oct(iv)]);
  const info = seq([
    seq([oid("1.2.840.113549.1.5.13"), seq([kdf, cipher])]),
    oct(new Uint8Array(encrypted)),
  ]);
  return pem(
    "ENCRYPTED PRIVATE KEY",
    buf(unb64(forge.util.encode64(asn.toDer(info).getBytes()))),
  );
}
interface VaultCiphertext {
  salt: string;
  iv: string;
  ciphertext: string;
}

export function createRecoveryCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const code = Array.from(bytes, (value) => value.toString(16).padStart(2, "0")).join("");
  bytes.fill(0);
  return code;
}

async function encryptVaultRecord(secret: string, raw: ArrayBuffer): Promise<VaultCiphertext> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await subtle().importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle().deriveKey(
    { name: "PBKDF2", salt: buf(salt), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"],
  );
  const ciphertext = await subtle().encrypt({ name: "AES-GCM", iv: buf(iv) }, key, raw);
  return { salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext) };
}

async function decryptVaultRecord(secret: string, record: VaultCiphertext) {
  const material = await subtle().importKey("raw", enc.encode(secret), "PBKDF2", false, ["deriveKey"]);
  const key = await subtle().deriveKey(
    { name: "PBKDF2", salt: buf(unb64(record.salt)), iterations: 600000, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"],
  );
  return subtle().decrypt(
    { name: "AES-GCM", iv: buf(unb64(record.iv)) },
    key,
    buf(unb64(record.ciphertext)),
  );
}

function normalizeRecoveryCode(code: string) {
  const normalized = code.replace(/[\s-]/g, "").toLowerCase();
  if (!/^[0-9a-f]{48}$/.test(normalized)) {
    throw new Error("Mã khôi phục không đúng định dạng.");
  }
  return normalized;
}

async function importVaultPrivate(raw: ArrayBuffer): Promise<LocalKey> {
  try {
    const privateKey = await subtle().importKey(
      "pkcs8",
      raw,
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["decrypt"],
    );
    if ((privateKey.algorithm as RsaKeyAlgorithm).modulusLength !== 3072) throw Error();
    const jwk = await subtle().exportKey("jwk", privateKey);
    const publicKey = await subtle().importKey(
      "jwk",
      { kty: "RSA", n: jwk.n, e: jwk.e, alg: "RSA-OAEP-256", ext: true, key_ops: ["encrypt"] },
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["encrypt"],
    );
    const spki = await subtle().exportKey("spki", publicKey);
    return { privateKey, fingerprint: await sha(spki), publicPEM: pem("PUBLIC KEY", spki) };
  } finally {
    new Uint8Array(raw).fill(0);
  }
}

export async function encryptPrivateForVault(privateKey: CryptoKey, pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN cần đúng 6 chữ số.");
  const recoveryCode = createRecoveryCode();
  const raw = await subtle().exportKey("pkcs8", privateKey);
  try {
    const [pinRecord, recoveryRecord] = await Promise.all([
      encryptVaultRecord(pin, raw),
      encryptVaultRecord(recoveryCode, raw),
    ]);
    return {
      encryptedPrivateKey: JSON.stringify({ v: 2, pin: pinRecord, recovery: recoveryRecord }),
      recoveryCode,
    };
  } finally {
    new Uint8Array(raw).fill(0);
  }
}

export async function reencryptPrivateForVault(
  privateKey: CryptoKey,
  pin: string,
  previousValue: string,
) {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN cần đúng 6 chữ số.");
  parseVaultValue(previousValue);
  const raw = await subtle().exportKey("pkcs8", privateKey);
  try {
    const pinRecord = await encryptVaultRecord(pin, raw);
    const recoveryCode = createRecoveryCode();
    const recoveryRecord = await encryptVaultRecord(recoveryCode, raw);
    return {
      encryptedPrivateKey: JSON.stringify({ v: 2, pin: pinRecord, recovery: recoveryRecord }),
      recoveryCode,
    };
  } finally {
    new Uint8Array(raw).fill(0);
  }
}

function parseVaultValue(value: string) {
  const record = JSON.parse(value) as {
    v: number;
    salt?: string;
    iv?: string;
    ciphertext?: string;
    pin?: VaultCiphertext;
    recovery?: VaultCiphertext;
  };
  if (record.v === 1 && record.salt && record.iv && record.ciphertext) {
    return { pin: { salt: record.salt, iv: record.iv, ciphertext: record.ciphertext }, recovery: null };
  }
  if (
    record.v === 2 &&
    record.pin?.salt &&
    record.pin.iv &&
    record.pin.ciphertext &&
    record.recovery?.salt &&
    record.recovery.iv &&
    record.recovery.ciphertext
  ) {
    return { pin: record.pin, recovery: record.recovery };
  }
  throw new Error("Định dạng kho khóa không hợp lệ.");
}

export async function decryptPrivateFromVault(value: string, pin: string): Promise<LocalKey> {
  if (!/^\d{6}$/.test(pin)) throw new Error("PIN cần đúng 6 chữ số.");
  try {
    const parsed = parseVaultValue(value);
    return await importVaultPrivate(await decryptVaultRecord(pin, parsed.pin));
  } catch {
    throw new Error("PIN không đúng hoặc khóa bí mật trong kho bị lỗi.");
  }
}

export async function decryptPrivateFromRecovery(
  value: string,
  recoveryCode: string,
): Promise<LocalKey> {
  try {
    const parsed = parseVaultValue(value);
    if (!parsed.recovery) throw new Error("Kho khóa chưa có mã khôi phục.");
    return await importVaultPrivate(
      await decryptVaultRecord(normalizeRecoveryCode(recoveryCode), parsed.recovery),
    );
  } catch {
    throw new Error("Mã khôi phục không đúng hoặc khóa bí mật trong kho bị lỗi.");
  }
}
export async function generateKey(_legacyPass?: string) {
  const pair = (await subtle().generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    true,
    ["encrypt", "decrypt"],
  )) as CryptoKeyPair;
  const spki = await subtle().exportKey("spki", pair.publicKey),
    publicPEM = pem("PUBLIC KEY", spki);
  return {
    local: {
      privateKey: pair.privateKey,
      publicPEM,
      fingerprint: await sha(spki),
    } as LocalKey,
  };
}
export async function importEncryptedPrivate(
  text: string,
  pass: string,
): Promise<LocalKey> {
  try {
    if (
      text.length > 16000 ||
      !text.startsWith("-----BEGIN ENCRYPTED PRIVATE KEY-----")
    )
      throw Error();
    const top = children(asn.fromDer(forge.util.decode64(b64(pemData(text))))),
      alg = children(top[0]);
    if (oidValue(alg[0]) !== "1.2.840.113549.1.5.13") throw Error();
    const params = children(alg[1]),
      kdf = children(params[0]),
      cipher = children(params[1]);
    if (
      oidValue(kdf[0]) !== "1.2.840.113549.1.5.12" ||
      oidValue(cipher[0]) !== "2.16.840.1.101.3.4.1.42"
    )
      throw Error();
    const kparams = children(kdf[1]),
      salt = unb64(forge.util.encode64(str(kparams[0]))),
      iterations = asn.derToInteger(str(kparams[1]));
    if (iterations < 100000 || iterations > 2000000 || salt.length < 16)
      throw Error();
    const prf = kparams.find((n, i) => i >= 2 && n.type === T.SEQUENCE);
    if (!prf || oidValue(children(prf)[0]) !== "1.2.840.113549.2.9")
      throw Error();
    const iv = unb64(forge.util.encode64(str(cipher[1]))),
      key = await derive(pass, salt, iterations);
    const raw = await subtle().decrypt(
      { name: "AES-CBC", iv: buf(iv) },
      key,
      buf(unb64(forge.util.encode64(str(top[1])))),
    );
    const privateKey = await subtle().importKey(
      "pkcs8",
      raw,
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["decrypt"],
    );
    new Uint8Array(raw).fill(0);
    const jwk = await subtle().exportKey("jwk", privateKey);
    const publicKey = await subtle().importKey(
      "jwk",
      {
        kty: "RSA",
        n: jwk.n,
        e: jwk.e,
        alg: "RSA-OAEP-256",
        ext: true,
        key_ops: ["encrypt"],
      },
      { name: "RSA-OAEP", hash: "SHA-256" },
      true,
      ["encrypt"],
    );
    if ((privateKey.algorithm as RsaKeyAlgorithm).modulusLength !== 3072)
      throw Error();
    const spki = await subtle().exportKey("spki", publicKey);
    return {
      privateKey,
      fingerprint: await sha(spki),
      publicPEM: pem("PUBLIC KEY", spki),
    };
  } catch {
    throw new Error(
      "Không mở được khóa. Hãy kiểm tra mật khẩu bảo vệ khóa và chọn đúng tệp PKCS#8 PBES2 / RSA-3072.",
    );
  }
}
export async function wrapFor(
  raw: ArrayBuffer,
  recipient: PublicKey,
): Promise<Grant> {
  if (
    (await publicFingerprint(recipient.public_key_pem)) !==
    recipient.fingerprint_sha256
  )
    throw new Error("Dấu vân tay khóa công khai không khớp với khóa đã chọn.");
  const key = await importPublic(recipient.public_key_pem);
  if ((key.algorithm as RsaKeyAlgorithm).modulusLength !== 3072)
    throw new Error("Khóa cần RSA-3072.");
  return {
    user_id: recipient.user_id,
    public_key_id: recipient.id,
    fingerprint: recipient.fingerprint_sha256,
    wrapped_key: b64(await subtle().encrypt("RSA-OAEP", key, raw)),
  };
}
export async function encryptFile(
  file: File,
  recipients: PublicKey[],
  stage: (n: number) => void,
  signal?: AbortSignal,
): Promise<VaultPackage> {
  const check = () => {
    if (signal?.aborted) throw new Error("Đã hủy mã hóa.");
  };
  check();
  if (file.size > 50 * 1024 * 1024)
    throw new Error("Tệp vượt giới hạn 50 MiB.");
  const start = performance.now(),
    plain = await file.arrayBuffer();
  check();
  const manifest = enc.encode(JSON.stringify({ sha256: await sha(plain) })),
    prefix = new Uint8Array(4);
  new DataView(prefix.buffer).setUint32(0, manifest.length);
  const body = join(prefix, manifest, new Uint8Array(plain));
  stage(1);
  const key = (await subtle().generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  )) as CryptoKey;
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const meta = {
    file_id: crypto.randomUUID(),
    package_version: 1,
    original_filename: file.name,
    mime_type: file.type || "application/octet-stream",
    original_size: file.size,
  };
  const aad = canonicalAAD(meta),
    encrypted = new Uint8Array(
      await subtle().encrypt(
        {
          name: "AES-GCM",
          iv: nonce,
          additionalData: enc.encode(aad),
          tagLength: 128,
        },
        key,
        buf(body),
      ),
    );
  body.fill(0);
  new Uint8Array(plain).fill(0);
  stage(2);
  check();
  const raw = await subtle().exportKey("raw", key);
  const wrapped_keys = await Promise.all(
    recipients.map((k) => wrapFor(raw, k)),
  );
  new Uint8Array(raw).fill(0);
  stage(3);
  check();
  return {
    ...meta,
    aad,
    algorithm: "AES-256-GCM+RSA-OAEP-SHA256",
    nonce: b64(nonce),
    authentication_tag: b64(encrypted.slice(-16)),
    ciphertext: b64(encrypted.slice(0, -16)),
    encrypted_size: encrypted.length,
    wrapped_keys,
    encryption_time_ms: performance.now() - start,
  };
}
export async function unwrapSession(p: VaultDecryptPackage, key: LocalKey) {
  for (const grant of p.wrapped_keys) {
    if (grant.fingerprint && grant.fingerprint !== key.fingerprint) continue;
    try {
      return await subtle().decrypt(
        "RSA-OAEP",
        key.privateKey,
        buf(unb64(grant.wrapped_key)),
      );
    } catch {
      // Downloaded packages omit key identifiers, so try each wrapped key.
    }
  }
  throw new Error(
    "Không mở được khóa phiên. Hãy nạp đúng phiên bản khóa của tệp.",
  );
}
export async function decryptPackage(
  p: VaultDecryptPackage,
  key: LocalKey,
  stage: (n: number) => void = () => {},
) {
  if (
    p.package_version !== 1 ||
    p.algorithm !== "AES-256-GCM+RSA-OAEP-SHA256" ||
    p.aad !== canonicalAAD(p) ||
    p.original_size > 50 * 1024 * 1024 ||
    p.original_size < 0
  )
    throw new Error("Gói mã hóa hoặc AAD không hợp lệ.");
  const start = performance.now(),
    raw = await unwrapSession(p, key);
  stage(1);
  try {
    const aes = await subtle().importKey("raw", raw, "AES-GCM", false, [
      "decrypt",
    ]);
    new Uint8Array(raw).fill(0);
    const data = join(unb64(p.ciphertext), unb64(p.authentication_tag));
    const body = new Uint8Array(
      await subtle().decrypt(
        {
          name: "AES-GCM",
          iv: buf(unb64(p.nonce)),
          additionalData: enc.encode(p.aad),
          tagLength: 128,
        },
        aes,
        buf(data),
      ),
    );
    stage(2);
    const len = new DataView(body.buffer).getUint32(0);
    if (len > 4096 || len + 4 > body.length) throw Error();
    const manifest = JSON.parse(dec.decode(body.subarray(4, 4 + len))),
      plain = body.slice(4 + len),
      hash = await sha(plain);
    body.fill(0);
    if (plain.length !== p.original_size || hash !== manifest.sha256)
      throw Error();
    stage(3);
    return { data: plain, hash, time: performance.now() - start };
  } catch {
    new Uint8Array(raw).fill(0);
    throw new Error(
      "Không xác thực được tệp. Bản mã, thẻ xác thực hoặc khóa không hợp lệ; hệ thống không xuất nội dung gốc.",
    );
  }
}
export async function cryptoScenario(code: string) {
  const start = performance.now(),
    pair = await generateKey("Temporary-Lab!2026"),
    pub = {
      id: 1,
      user_id: 1,
      public_key_pem: pair.local.publicPEM,
      fingerprint_sha256: pair.local.fingerprint,
    } as PublicKey;
  const plain = enc.encode(
      "SECUREVAULT — isolated synthetic security fixture. No user data.",
    ),
    file = new File([plain], "lab-fixture.txt", { type: "text/plain" }),
    p = await encryptFile(file, [pub], () => {});
  if (code === "KB1") {
    const recovered = await decryptPackage(p, pair.local),
      expected = await sha(plain),
      actual = await sha(recovered.data),
      different = b64(plain) !== p.ciphertext;
    return {
      status: expected === actual && different ? "Pass" : "Fail",
      evidence: {
        expected_sha256: expected,
        recovered_sha256: actual,
        ciphertext_preview: p.ciphertext.slice(0, 96),
        ciphertext_sha256: await sha(unb64(p.ciphertext)),
        checks: {
          ciphertext_differs: different,
          roundtrip_hash_match: expected === actual,
        },
        duration_ms: performance.now() - start,
      },
    };
  }
  if (code === "KB2") {
    const c = unb64(p.ciphertext);
    c[0] ^= 1;
    const t = unb64(p.authentication_tag);
    t[0] ^= 1;
    let ciphertextRejected = false,
      tagRejected = false;
    try {
      await decryptPackage({ ...p, ciphertext: b64(c) }, pair.local);
    } catch {
      ciphertextRejected = true;
    }
    try {
      await decryptPackage({ ...p, authentication_tag: b64(t) }, pair.local);
    } catch {
      tagRejected = true;
    }
    return {
      status: ciphertextRejected && tagRejected ? "Pass" : "Fail",
      evidence: {
        byte_offset: 0,
        error_name: "OperationError (GCM authentication)",
        no_plaintext_output: ciphertextRejected && tagRejected,
        checks: {
          ciphertext_rejected: ciphertextRejected,
          tag_rejected: tagRejected,
        },
        duration_ms: performance.now() - start,
      },
    };
  }
  const wrong = await generateKey("Temporary-Wrong!2026");
  let rejected = false;
  try {
    await subtle().decrypt(
      "RSA-OAEP",
      wrong.local.privateKey,
      buf(unb64(p.wrapped_keys[0].wrapped_key)),
    );
  } catch {
    rejected = true;
  }
  return {
    status: rejected ? "Pass" : "Fail",
    evidence: {
      fingerprint: pair.local.fingerprint,
      wrong_fingerprint: wrong.local.fingerprint,
      error_name: "OperationError (RSA-OAEP unwrap)",
      no_plaintext_output: rejected,
      duration_ms: performance.now() - start,
    },
  };
}
export async function benchmarkBrowser(
  progress: (done: number, total: number) => void,
  signal?: AbortSignal,
) {
  const pair = (await subtle().generateKey(
    {
      name: "RSA-OAEP",
      modulusLength: 3072,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256",
    },
    false,
    ["encrypt", "decrypt"],
  )) as CryptoKeyPair;
  const rows: Benchmark[] = [],
    total = 45;
  for (const type of ["txt", "pdf", "bin"])
    for (const size of [1, 10, 50]) {
      const data = new Uint8Array(size * 1024 * 1024);
      if (type === "bin") {
        for (let i = 0; i < data.length; i += 65536)
          crypto.getRandomValues(
            data.subarray(i, Math.min(i + 65536, data.length)),
          );
      } else {
        data.fill(65);
        if (type === "pdf")
          data.set(
            enc.encode(
              "%PDF-1.4\n% synthetic performance payload; not a rendered document\n",
            ),
          );
      }
      for (let run = 1; run <= 5; run++) {
        if (signal?.aborted)
          throw new Error("Đã hủy benchmark; chưa lưu batch chưa hoàn tất.");
        const key = (await subtle().generateKey(
            { name: "AES-GCM", length: 256 },
            true,
            ["encrypt", "decrypt"],
          )) as CryptoKey,
          iv = crypto.getRandomValues(new Uint8Array(12)),
          raw = await subtle().exportKey("raw", key);
        const start = performance.now();
        const encrypted = await subtle().encrypt(
          { name: "AES-GCM", iv },
          key,
          data,
        );
        const t1 = performance.now();
        const wrapped = await subtle().encrypt("RSA-OAEP", pair.publicKey, raw);
        const t2 = performance.now();
        const unwrapped = await subtle().decrypt(
          "RSA-OAEP",
          pair.privateKey,
          wrapped,
        );
        const t3 = performance.now();
        const recovered = await subtle().decrypt(
          { name: "AES-GCM", iv },
          await subtle().importKey("raw", unwrapped, "AES-GCM", false, [
            "decrypt",
          ]),
          encrypted,
        );
        const t4 = performance.now();
        if ((await sha(recovered)) !== (await sha(data)))
          throw new Error(
            "Kiểm tra tính toàn vẹn trong phép đo hiệu năng thất bại.",
          );
        new Uint8Array(raw).fill(0);
        new Uint8Array(unwrapped).fill(0);
        rows.push({
          file_size: data.length,
          file_type: type,
          algorithm: "WebCrypto AES-GCM + RSA-OAEP",
          encryption_time_ms: t1 - start,
          wrapping_time_ms: t2 - t1,
          unwrapping_time_ms: t3 - t2,
          decryption_time_ms: t4 - t3,
          total_time_ms: t4 - start,
          throughput_mbps: size / ((t1 - start) / 1000),
          run_number: run,
          environment_info: {
            runtime: "WebCrypto",
            user_agent: navigator.userAgent,
            hardware_concurrency: navigator.hardwareConcurrency,
            source: "client-reported",
            payload: type === "pdf" ? "Dữ liệu tổng hợp có phần đầu PDF" : type,
          },
        });
        progress(rows.length, total);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  return rows;
}
