export interface User {
  id: number;
  username: string;
  full_name: string;
  email: string;
  role: string;
}
export interface RecipientUser extends User {
  key: PublicKey;
}
export interface PublicKey {
  id: number;
  user_id: number;
  key_version: number;
  public_key_pem: string;
  fingerprint_sha256: string;
  status: string;
  created_at: string;
}
export interface Grant {
  user_id: number;
  public_key_id: number;
  fingerprint: string;
  wrapped_key: string;
}
export interface VaultPackage {
  package_version: number;
  file_id: string;
  original_filename: string;
  mime_type: string;
  original_size: number;
  encrypted_size: number;
  algorithm: string;
  nonce: string;
  authentication_tag: string;
  aad: string;
  ciphertext: string;
  wrapped_keys: Grant[];
  created_at?: string;
  encryption_time_ms?: number;
}
export type DecryptableGrant = Pick<Grant, "wrapped_key"> & Partial<Grant>;
export type VaultDecryptPackage = Omit<
  VaultPackage,
  "wrapped_keys" | "encrypted_size" | "created_at" | "encryption_time_ms"
> & {
  wrapped_keys: DecryptableGrant[];
};
export type VaultPackageDownload = Omit<
  VaultPackage,
  "wrapped_keys" | "encrypted_size" | "created_at" | "encryption_time_ms"
> & {
  wrapped_keys: Pick<Grant, "wrapped_key">[];
};
export interface VaultFile {
  id: string;
  owner_id: number;
  owner_name: string;
  original_filename: string;
  original_size: number;
  encrypted_size: number;
  mime_type: string;
  created_at: string;
  status: string;
  algorithm: string;
  nonce: string;
  authentication_tag: string;
  ciphertext_sha256: string;
  encryption_time_ms: number;
  recipients: {
    user_id: number;
    name: string;
    public_key_id: number;
    fingerprint: string;
    revoked: boolean;
  }[];
}
export interface Log {
  id: number;
  actor_id: number;
  user: string;
  action: string;
  resource: string | null;
  ip: string;
  result: string;
  timestamp: string;
  details: Record<string, unknown>;
}
export interface Overview {
  total_files: number;
  storage_bytes: number;
  shared_files: number;
  received_files: number;
  security_events: number;
  successful_decryptions: number;
  failed_access: number;
  recent_files: VaultFile[];
  activity: Log[];
  trends: { date: string; uploads: number }[];
  types: { name: string; value: number }[];
  events: { name: string; value: number }[];
}
export interface Benchmark {
  id?: number;
  file_size: number;
  file_type: string;
  algorithm: string;
  encryption_time_ms: number;
  decryption_time_ms: number;
  wrapping_time_ms: number;
  unwrapping_time_ms: number;
  total_time_ms: number;
  throughput_mbps: number;
  storage_overhead_bytes?: number;
  run_number: number;
  environment_info: Record<string, unknown>;
  created_at?: string;
}
export interface LabRun {
  id: number;
  scenario_code: string;
  executed_at: string;
  expected_result: string;
  status: string;
  evidence: Record<string, unknown>;
}
