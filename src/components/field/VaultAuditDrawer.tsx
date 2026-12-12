import { useEffect, useMemo, useState } from "react";
import { Download, History, Search, X } from "lucide-react";
import {
  AUDIT_KIND_LABELS,
  buildAuditCsv,
  filterAuditEntries,
  summarizeAuditHistory,
  type AuditCategory,
  type CryptographicAuditEntry,
} from "@/field/auditHistory";
import { downloadTextFile } from "@/field/chain";
import type { Packet } from "@/field/store";

function formatShortTimestamp(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const CATEGORY_TABS: Array<{ id: AuditCategory | "all"; label: string }> = [
  { id: "all", label: "All Events" },
  { id: "mutation", label: "Modifications" },
  { id: "sync", label: "Sync & Relay" },
  { id: "verification", label: "Verifications" },
  { id: "export", label: "Exports" },
];

export function VaultAuditDrawer({
  open,
  onClose,
  entries,
  packets,
  initialPacketId = "all",
}: {
  open: boolean;
  onClose: () => void;
  entries: CryptographicAuditEntry[];
  packets: Packet[];
  initialPacketId?: string | "all";
}) {
  const [packetFilter, setPacketFilter] = useState<string>(initialPacketId);
  const [categoryFilter, setCategoryFilter] = useState<AuditCategory | "all">("all");
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) {
      setPacketFilter(initialPacketId);
    }
  }, [open, initialPacketId]);

  // Keep packetFilter valid against known packets/entries
  const activePacketFilter = useMemo(() => {
    if (packetFilter === "all") return "all";
    if (packets.some((p) => p.id === packetFilter) || entries.some((e) => e.packetId === packetFilter)) {
      return packetFilter;
    }
    return "all";
  }, [packetFilter, packets, entries]);

  const filtered = useMemo(
    () =>
      filterAuditEntries(entries, {
        packetId: activePacketFilter,
        category: categoryFilter,
        search,
      }),
    [entries, activePacketFilter, categoryFilter, search],
  );

  const summary = useMemo(() => summarizeAuditHistory(filtered), [filtered]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/35 backdrop-blur-[1px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Offline Cryptographic Audit History"
        className="flex h-full w-full max-w-[600px] flex-col border-l border-line-strong bg-paper text-ink"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line bg-paper-warm px-4 py-3">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <History className="size-3.5 text-teal" aria-hidden />
              <span>AUCTUM custody ledger · offline log</span>
            </p>
            <h2 className="wordmark mt-0.5 text-2xl">Cryptographic Audit History</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit history"
            className="inline-flex min-h-10 min-w-10 items-center justify-center border border-line-strong bg-paper text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>

        {/* Quantitative summary ribbon */}
        <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
          <div className="bg-elevated px-3 py-2">
            <p className="eyebrow">Entries</p>
            <p className="stat mt-0.5 text-sm text-ink">{summary.total}</p>
          </div>
          <div className="bg-elevated px-3 py-2">
            <p className="eyebrow">Mutations</p>
            <p className="stat mt-0.5 text-sm text-ink">{summary.mutations}</p>
          </div>
          <div className="bg-elevated px-3 py-2">
            <p className="eyebrow">Pending Sync</p>
            <p className={`stat mt-0.5 text-sm ${summary.pendingSyncs > 0 ? "text-review" : "text-verified"}`}>
              {summary.pendingSyncs}
            </p>
          </div>
          <div className="bg-elevated px-3 py-2">
            <p className="eyebrow">Last Sync</p>
            <p className="stat mt-0.5 truncate text-xs text-ink" title={summary.lastSyncedAt ?? undefined}>
              {formatShortTimestamp(summary.lastSyncedAt)}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="space-y-2.5 border-b border-line bg-paper px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 min-w-[11rem]">
              <span className="sr-only">Search audit history</span>
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-sage" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search hash, parcel code, photo, or sync detail..."
                className="min-h-9 w-full border border-line-strong bg-paper pl-8 pr-2.5 text-xs text-ink"
              />
            </label>
            <label className="min-w-[9rem]">
              <span className="sr-only">Filter by packet</span>
              <select
                value={activePacketFilter}
                onChange={(e) => setPacketFilter(e.target.value)}
                className="min-h-9 w-full border border-line-strong bg-paper px-2 text-xs text-ink"
              >
                <option value="all">All packets ({packets.length})</option>
                {packets.map((pkt) => (
                  <option key={pkt.id} value={pkt.id}>
                    {pkt.code} · {pkt.address}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap gap-1">
            {CATEGORY_TABS.map((tab) => {
              const active = categoryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`min-h-8 border px-2.5 text-[11px] whitespace-nowrap ${
                    active ? "border-ink bg-ink text-paper" : "border-line-strong bg-elevated text-ink"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological Audit Timeline */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {filtered.length === 0 ? (
            <div className="border border-line bg-elevated p-4 text-xs text-sage">
              {entries.length === 0
                ? "No cryptographic audit events logged yet. Seal a survey packet, append field photos, verify a Merkle chain, or flush the offline sync outbox to populate the local ledger."
                : "No audit records match the active packet or search filter."}
            </div>
          ) : (
            <ol className="space-y-2.5">
              {filtered.map((entry) => {
                const isSyncPending = entry.syncState === "queued" || entry.syncState === "offline_local";
                const isVerified = entry.syncState === "synced" || entry.kind === "chain_verified";
                const isWarning = entry.kind === "tamper_drill";

                const syncText =
                  entry.syncState === "synced"
                    ? "SYNCED"
                    : entry.syncState === "queued"
                      ? "QUEUED OFFLINE"
                      : entry.syncState === "offline_local"
                        ? "LOCAL ONLY"
                        : "VERIFICATION LOG";

                const stateColorClass = isWarning
                  ? "text-oxblood"
                  : isSyncPending
                    ? "text-review"
                    : isVerified
                      ? "text-verified"
                      : "text-sage";

                const merkleRotated =
                  entry.prevMerkle && entry.nextMerkle && entry.prevMerkle !== entry.nextMerkle;

                return (
                  <li key={entry.id} className="border border-line bg-elevated/60 p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="stat font-semibold text-ink">#{entry.seq}</span>
                        <span aria-hidden>·</span>
                        <span className="font-semibold text-ink">{AUDIT_KIND_LABELS[entry.kind]}</span>
                        <span aria-hidden>·</span>
                        <span className="stat text-sage">{entry.jobCode}</span>
                      </div>
                      <span className={`stat text-[11px] font-medium ${stateColorClass}`}>{syncText}</span>
                    </div>

                    <p className="mt-1 text-sm font-medium text-ink">{entry.summary}</p>
                    <p className="mt-0.5 text-xs text-sage">{entry.detail}</p>

                    <div className="mt-2 grid gap-1 border-t border-line pt-2 text-[11px] text-sage sm:grid-cols-2">
                      <div>
                        <span className="eyebrow">Local time: </span>
                        <span className="stat text-ink">{formatShortTimestamp(entry.at)}</span>
                      </div>
                      <div>
                        <span className="eyebrow">Sync time: </span>
                        <span
                          className={`stat ${
                            entry.syncedAt
                              ? "text-verified"
                              : entry.syncState === "n/a"
                                ? "text-sage"
                                : "text-review"
                          }`}
                        >
                          {entry.syncedAt
                            ? formatShortTimestamp(entry.syncedAt)
                            : entry.syncState === "n/a"
                              ? "Local audit only"
                              : "Pending relay"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1.5 space-y-1 text-[11px] text-sage">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{entry.onlineAtEvent ? "Connectivity: ONLINE" : "Connectivity: OFFLINE"}</span>
                        <span aria-hidden>·</span>
                        <span className="stat">Records: {entry.recordCount}</span>
                        {merkleRotated && (
                          <>
                            <span aria-hidden>·</span>
                            <span className="stat text-teal">Merkle rotated</span>
                          </>
                        )}
                      </div>

                      {entry.prevMerkle && merkleRotated && (
                        <p className="stat break-all text-[10px] text-sage">
                          Prev root: {entry.prevMerkle.slice(0, 24)}...
                        </p>
                      )}
                      {entry.nextMerkle && (
                        <p className="stat break-all text-[10px] text-ink">
                          Root: {entry.nextMerkle}
                        </p>
                      )}
                      <p className="stat break-all text-[10px] text-sage">
                        Entry SHA-256: {entry.entryHash}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Footer exports */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper-warm px-4 py-3">
          <span className="stat text-xs text-sage">
            Showing {filtered.length} of {entries.length} local audit entries
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                downloadTextFile(
                  `fieldwright-audit-history-${new Date().toISOString().slice(0, 10)}.csv`,
                  buildAuditCsv(filtered),
                  "text/csv;charset=utf-8",
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 border border-line-strong bg-paper px-3 text-xs text-ink disabled:opacity-40"
            >
              <Download className="size-3.5" aria-hidden />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() =>
                downloadTextFile(
                  `fieldwright-audit-history-${new Date().toISOString().slice(0, 10)}.json`,
                  JSON.stringify(
                    {
                      schema: "auctum.fieldwright.audit.v1",
                      exportedAt: new Date().toISOString(),
                      summary,
                      entries: filtered,
                    },
                    null,
                    2,
                  ),
                  "application/json",
                )
              }
              className="inline-flex min-h-9 items-center gap-1.5 bg-ink px-3 text-xs font-medium text-paper disabled:opacity-40"
            >
              <Download className="size-3.5" aria-hidden />
              <span>Export JSON</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
