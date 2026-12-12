import { canon, digestHex } from "@/field/chain";

export type AuditEventKind =
  | "packet_sealed"
  | "photo_appended"
  | "atlas_filed"
  | "sync_queued"
  | "sync_flushed"
  | "cloud_synced"
  | "chain_verified"
  | "tamper_drill"
  | "bundle_exported"
  | "ortho_ingested";

export type AuditCategory = "mutation" | "sync" | "verification" | "export";

export type AuditSyncState = "offline_local" | "queued" | "synced" | "n/a";

export type CryptographicAuditEntry = {
  id: string;
  seq: number;
  at: string;
  syncedAt: string | null;
  kind: AuditEventKind;
  category: AuditCategory;
  packetId: string;
  jobId: string;
  jobCode: string;
  address: string;
  onlineAtEvent: boolean;
  syncState: AuditSyncState;
  summary: string;
  detail: string;
  prevMerkle: string | null;
  nextMerkle: string | null;
  recordCount: number;
  entryHash: string;
};

export type AuditFilterOptions = {
  packetId?: string | "all";
  category?: AuditCategory | "all";
  search?: string;
};

export type AuditSummary = {
  total: number;
  mutations: number;
  syncEvents: number;
  pendingSyncs: number;
  verifications: number;
  lastModifiedAt: string | null;
  lastSyncedAt: string | null;
};

export const AUDIT_KIND_LABELS: Record<AuditEventKind, string> = {
  packet_sealed: "Packet Sealed",
  photo_appended: "Photo Appended",
  atlas_filed: "Atlas Filed",
  sync_queued: "Queued Offline",
  sync_flushed: "Relay Flushed",
  cloud_synced: "Cloud Synced",
  chain_verified: "Merkle Verified",
  tamper_drill: "Tamper Drill",
  bundle_exported: "Bundle Exported",
  ortho_ingested: "GeoTIFF Ortho Linked",
};

export function categoryForAuditKind(kind: AuditEventKind): AuditCategory {
  switch (kind) {
    case "packet_sealed":
    case "photo_appended":
    case "atlas_filed":
    case "ortho_ingested":
      return "mutation";
    case "sync_queued":
    case "sync_flushed":
    case "cloud_synced":
      return "sync";
    case "chain_verified":
    case "tamper_drill":
      return "verification";
    case "bundle_exported":
      return "export";
  }
}

export async function createAuditEntry(
  prevEntry: CryptographicAuditEntry | null,
  input: {
    at?: string;
    syncedAt?: string | null;
    kind: AuditEventKind;
    packetId: string;
    jobId: string;
    jobCode: string;
    address: string;
    onlineAtEvent: boolean;
    syncState: AuditSyncState;
    summary: string;
    detail: string;
    prevMerkle?: string | null;
    nextMerkle?: string | null;
    recordCount: number;
  },
): Promise<CryptographicAuditEntry> {
  const seq = prevEntry ? prevEntry.seq + 1 : 1;
  const at = input.at ?? new Date().toISOString();
  const category = categoryForAuditKind(input.kind);
  const prevHash = prevEntry?.entryHash ?? "0".repeat(64);
  const entryHash = await digestHex(
    canon({
      seq,
      at,
      syncedAt: input.syncedAt ?? null,
      kind: input.kind,
      packetId: input.packetId,
      jobCode: input.jobCode,
      syncState: input.syncState,
      prevMerkle: input.prevMerkle ?? null,
      nextMerkle: input.nextMerkle ?? null,
      recordCount: input.recordCount,
      prevHash,
    }),
  );

  return {
    id: `aud-${seq}-${Date.now().toString(36)}-${entryHash.slice(0, 6)}`,
    seq,
    at,
    syncedAt: input.syncedAt ?? null,
    kind: input.kind,
    category,
    packetId: input.packetId,
    jobId: input.jobId,
    jobCode: input.jobCode,
    address: input.address,
    onlineAtEvent: input.onlineAtEvent,
    syncState: input.syncState,
    summary: input.summary,
    detail: input.detail,
    prevMerkle: input.prevMerkle ?? null,
    nextMerkle: input.nextMerkle ?? null,
    recordCount: input.recordCount,
    entryHash,
  };
}

export function filterAuditEntries(
  entries: CryptographicAuditEntry[],
  options: AuditFilterOptions,
): CryptographicAuditEntry[] {
  const query = (options.search ?? "").trim().toLowerCase();
  return entries.filter((entry) => {
    if (options.packetId && options.packetId !== "all" && entry.packetId !== options.packetId) {
      return false;
    }
    if (options.category && options.category !== "all" && entry.category !== options.category) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      entry.jobCode,
      entry.address,
      entry.summary,
      entry.detail,
      entry.prevMerkle ?? "",
      entry.nextMerkle ?? "",
      entry.entryHash,
      AUDIT_KIND_LABELS[entry.kind],
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function summarizeAuditHistory(entries: CryptographicAuditEntry[]): AuditSummary {
  if (entries.length === 0) {
    return {
      total: 0,
      mutations: 0,
      syncEvents: 0,
      pendingSyncs: 0,
      verifications: 0,
      lastModifiedAt: null,
      lastSyncedAt: null,
    };
  }

  let mutations = 0;
  let syncEvents = 0;
  let verifications = 0;
  let lastModifiedAt: string | null = null;
  let lastSyncedAt: string | null = null;
  const packetLatestSyncState = new Map<string, AuditSyncState>();

  // Entries may be stored newest-first or oldest-first; sort ascending by seq/timestamp for sync tracking
  const sortedAsc = [...entries].sort((a, b) => a.seq - b.seq || a.at.localeCompare(b.at));
  for (const e of sortedAsc) {
    if (e.category === "mutation") {
      mutations += 1;
      lastModifiedAt = e.at;
    }
    if (e.category === "sync") {
      syncEvents += 1;
    }
    if (e.category === "verification") {
      verifications += 1;
    }
    if (e.syncedAt) {
      if (!lastSyncedAt || e.syncedAt > lastSyncedAt) {
        lastSyncedAt = e.syncedAt;
      }
    }
    if (e.syncState !== "n/a") {
      packetLatestSyncState.set(e.packetId, e.syncState);
    }
  }

  let pendingSyncs = 0;
  for (const state of packetLatestSyncState.values()) {
    if (state === "offline_local" || state === "queued") {
      pendingSyncs += 1;
    }
  }

  return {
    total: entries.length,
    mutations,
    syncEvents,
    pendingSyncs,
    verifications,
    lastModifiedAt,
    lastSyncedAt,
  };
}

export function buildAuditCsv(entries: CryptographicAuditEntry[]): string {
  const rows = [
    [
      "Seq",
      "Local Timestamp",
      "Sync Timestamp",
      "Event",
      "Category",
      "Job Code",
      "Address",
      "Connectivity",
      "Sync State",
      "Records",
      "Previous Merkle",
      "Updated Merkle",
      "Entry SHA-256",
      "Summary",
      "Detail",
    ],
    ...entries.map((e) => [
      String(e.seq),
      e.at,
      e.syncedAt ?? "",
      AUDIT_KIND_LABELS[e.kind],
      e.category,
      e.jobCode,
      e.address,
      e.onlineAtEvent ? "ONLINE" : "OFFLINE",
      e.syncState,
      String(e.recordCount),
      e.prevMerkle ?? "",
      e.nextMerkle ?? "",
      e.entryHash,
      e.summary,
      e.detail,
    ]),
  ];

  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
}
