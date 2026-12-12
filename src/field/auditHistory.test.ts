import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAuditCsv,
  createAuditEntry,
  filterAuditEntries,
  summarizeAuditHistory,
  type CryptographicAuditEntry,
} from "./auditHistory";

test("createAuditEntry chains sequential entries and detects Merkle transitions", async () => {
  const first = await createAuditEntry(null, {
    at: "2026-12-12T08:00:00.000Z",
    kind: "packet_sealed",
    packetId: "pkt-fw-1841",
    jobId: "fw-1841",
    jobCode: "FW-1841",
    address: "1200 W Euless Blvd",
    onlineAtEvent: false,
    syncState: "queued",
    summary: "Sealed offline with 6 records",
    detail: "Merkle root committed locally while cellular relay unavailable.",
    prevMerkle: null,
    nextMerkle: "a1b2c3d4".repeat(8),
    recordCount: 6,
  });

  const second = await createAuditEntry(first, {
    at: "2026-12-12T08:04:10.000Z",
    kind: "photo_appended",
    packetId: "pkt-fw-1841",
    jobId: "fw-1841",
    jobCode: "FW-1841",
    address: "1200 W Euless Blvd",
    onlineAtEvent: false,
    syncState: "queued",
    summary: "Appended rig frame #7",
    detail: "Advanced SHA-256 chain and rotated Merkle root.",
    prevMerkle: first.nextMerkle,
    nextMerkle: "e5f60718".repeat(8),
    recordCount: 7,
  });

  const third = await createAuditEntry(second, {
    at: "2026-12-12T08:12:00.000Z",
    syncedAt: "2026-12-12T08:12:00.000Z",
    kind: "sync_flushed",
    packetId: "pkt-fw-1841",
    jobId: "fw-1841",
    jobCode: "FW-1841",
    address: "1200 W Euless Blvd",
    onlineAtEvent: true,
    syncState: "synced",
    summary: "Flushed offline packet to relay",
    detail: "Queued modifications confirmed on Atlas desk.",
    prevMerkle: second.nextMerkle,
    nextMerkle: second.nextMerkle,
    recordCount: 7,
  });

  assert.equal(first.seq, 1);
  assert.equal(second.seq, 2);
  assert.equal(third.seq, 3);
  assert.notEqual(first.entryHash, second.entryHash);
  assert.equal(first.entryHash.length, 64);

  const entries: CryptographicAuditEntry[] = [third, second, first];
  const summary = summarizeAuditHistory(entries);
  assert.equal(summary.total, 3);
  assert.equal(summary.mutations, 2);
  assert.equal(summary.syncEvents, 1);
  assert.equal(summary.pendingSyncs, 0);
  assert.equal(summary.lastModifiedAt, "2026-12-12T08:04:10.000Z");
  assert.equal(summary.lastSyncedAt, "2026-12-12T08:12:00.000Z");

  const filtered = filterAuditEntries(entries, { category: "mutation", search: "rig frame" });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0]?.id, second.id);

  const csv = buildAuditCsv(entries);
  assert.match(csv, /"FW-1841"/);
  assert.match(csv, /"2026-12-12T08:12:00\.000Z"/);
});
