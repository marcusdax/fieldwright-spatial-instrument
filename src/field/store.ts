import { create } from "zustand";
import { appendRecord, merkleRoot, type EvidenceRecord } from "@/field/chain";
import {
  emptyWalk,
  jobById,
  JOBS,
  takeoff,
  type DelegateId,
  type Fix,
  type HeadId,
  type ViewId,
  type Walk,
} from "@/field/model";

export type Packet = {
  id: string;
  jobId: string;
  code: string;
  address: string;
  sealedAt: string;
  merkle: string;
  records: EvidenceRecord[];
  tier: string;
  squares: number;
  areaSqFt: number;
  pitch: string;
  material: string;
  bundles: number | null;
  atlasFiled: boolean;
  head: HeadId;
  delegate: DelegateId;
  stride: 1 | 2 | 4;
  label: string;
};

type Persisted = {
  online: boolean;
  view: ViewId;
  activeJobId: string;
  consented: string[];
  walks: Record<string, Walk>;
  fixes: Record<string, Fix>;
  packets: Packet[];
  head: HeadId;
  delegate: DelegateId;
  stride: 1 | 2 | 4;
  plan: boolean;
  selectedPlane: string | null;
};

const KEY = "fieldwright-spatial-v1";

function seedWalks(): Record<string, Walk> {
  return Object.fromEntries(JOBS.map((job) => [job.id, emptyWalk()]));
}

function seedFixes(): Record<string, Fix> {
  return Object.fromEntries(JOBS.map((job) => [job.id, { mode: "none" as const }]));
}

const initial: Persisted = {
  online: true,
  view: "ground",
  activeJobId: JOBS[0]!.id,
  consented: [],
  walks: seedWalks(),
  fixes: seedFixes(),
  packets: [],
  head: "structnet",
  delegate: "nnapi",
  stride: 2,
  plan: false,
  selectedPlane: "n",
};

type FieldState = Persisted & {
  hydrated: boolean;
  sealing: boolean;
  sealError: string;
  verifyNote: string;
  hydrate: () => void;
  setView: (view: ViewId) => void;
  setJob: (id: string) => void;
  setOnline: (online: boolean) => void;
  grantConsent: () => void;
  addFrame: () => void;
  mergeTopology: () => void;
  confirmLabel: () => void;
  acceptScale: (feet: number) => void;
  setPlumb: (deg: number) => void;
  addSam: (planeId: string, u: number, v: number) => void;
  setHead: (head: HeadId) => void;
  setDelegate: (delegate: DelegateId) => void;
  setStride: (stride: 1 | 2 | 4) => void;
  setPlan: (plan: boolean) => void;
  setSelected: (id: string) => void;
  setFix: (fix: Fix) => void;
  seal: () => Promise<void>;
  fileAtlas: (packetId: string) => void;
  setVerifyNote: (note: string) => void;
  resetBook: () => void;
};

function persist(state: FieldState) {
  if (typeof window === "undefined") return;
  const data: Persisted = {
    online: state.online,
    view: state.view,
    activeJobId: state.activeJobId,
    consented: state.consented,
    walks: state.walks,
    fixes: state.fixes,
    packets: state.packets,
    head: state.head,
    delegate: state.delegate,
    stride: state.stride,
    plan: state.plan,
    selectedPlane: state.selectedPlane,
  };
  window.localStorage.setItem(KEY, JSON.stringify(data));
}

function walkOf(state: Persisted, id = state.activeJobId): Walk {
  return state.walks[id] ?? emptyWalk();
}

export const useField = create<FieldState>((set, get) => ({
  ...initial,
  hydrated: false,
  sealing: false,
  sealError: "",
  verifyNote: "",
  hydrate: () => {
    if (typeof window === "undefined" || get().hydrated) return;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) {
        set({ hydrated: true });
        return;
      }
      const saved = JSON.parse(raw) as Partial<Persisted>;
      set({
        ...initial,
        ...saved,
        walks: { ...seedWalks(), ...saved.walks },
        fixes: { ...seedFixes(), ...saved.fixes },
        hydrated: true,
      });
    } catch {
      set({ hydrated: true });
    }
  },
  setView: (view) => {
    set({ view });
    persist(get());
  },
  setJob: (id) => {
    const job = jobById(id);
    set({ activeJobId: id, selectedPlane: job.planes[0]?.id ?? null, view: "survey", sealError: "" });
    persist(get());
  },
  setOnline: (online) => {
    set({ online });
    persist(get());
  },
  grantConsent: () => {
    const id = get().activeJobId;
    if (get().consented.includes(id)) return;
    set({ consented: [...get().consented, id] });
    persist(get());
  },
  addFrame: () => {
    const state = get();
    const job = jobById(state.activeJobId);
    if (!state.consented.includes(job.id)) return;
    const walk = walkOf(state);
    if (walk.frames >= job.frameTarget) return;
    set({
      walks: { ...state.walks, [job.id]: { ...walk, frames: walk.frames + 1 } },
    });
    persist(get());
  },
  mergeTopology: () => {
    const state = get();
    const job = jobById(state.activeJobId);
    const walk = walkOf(state);
    if (!job.needsMerge || walk.frames < 4) return;
    set({ walks: { ...state.walks, [job.id]: { ...walk, merged: true } }, selectedPlane: "e" });
    persist(get());
  },
  confirmLabel: () => {
    const state = get();
    const job = jobById(state.activeJobId);
    const walk = walkOf(state);
    set({ walks: { ...state.walks, [job.id]: { ...walk, ocrConfirmed: true } } });
    persist(get());
  },
  acceptScale: (feet) => {
    const state = get();
    const job = jobById(state.activeJobId);
    const walk = walkOf(state);
    const scaleFt = Number.isFinite(feet) && feet > 2 && feet < 80 ? feet : job.storyFt;
    set({ walks: { ...state.walks, [job.id]: { ...walk, scaleFt } } });
    persist(get());
  },
  setPlumb: (deg) => {
    const state = get();
    const job = jobById(state.activeJobId);
    const walk = walkOf(state);
    set({ walks: { ...state.walks, [job.id]: { ...walk, plumb: deg } } });
    persist(get());
  },
  addSam: (planeId, u, v) => {
    const state = get();
    const job = jobById(state.activeJobId);
    const walk = walkOf(state);
    const sam = [...walk.sam, { planeId, u, v }].slice(-8);
    set({ walks: { ...state.walks, [job.id]: { ...walk, sam } }, selectedPlane: planeId });
    persist(get());
  },
  setHead: (head) => {
    set({ head });
    persist(get());
  },
  setDelegate: (delegate) => {
    set({ delegate });
    persist(get());
  },
  setStride: (stride) => {
    set({ stride });
    persist(get());
  },
  setPlan: (plan) => {
    set({ plan });
    persist(get());
  },
  setSelected: (id) => set({ selectedPlane: id }),
  setFix: (fix) => {
    const id = get().activeJobId;
    set({ fixes: { ...get().fixes, [id]: fix } });
    persist(get());
  },
  seal: async () => {
    const state = get();
    const job = jobById(state.activeJobId);
    if (state.packets.some((p) => p.jobId === job.id)) return;
    set({ sealing: true, sealError: "" });
    try {
      const walk = walkOf(state);
      const fix = state.fixes[job.id] ?? { mode: "none" as const };
      const sheet = takeoff(job, walk);
      const at = new Date().toISOString();
      const records: EvidenceRecord[] = [];
      let cursor: EvidenceRecord | null = null;
      cursor = await appendRecord(cursor, "CONSENT", {
        job: job.code,
        scope: "roof geometry, surface condition, material label",
        faces: false,
      }, at);
      records.push(cursor);
      cursor = await appendRecord(cursor, "CAPTURE", {
        frames: walk.frames,
        head: state.head,
        delegate: state.delegate,
        stride: state.stride,
        plan: state.plan,
      }, at);
      records.push(cursor);
      cursor = await appendRecord(cursor, "ATTEST", {
        pitch: job.pitchLabel,
        squares: Number(sheet.squares.toFixed(2)),
        area: Math.round(sheet.areaSqFt),
        scaleFt: walk.scaleFt ?? 0,
        site: fix.mode,
        plumbDeg: Number(walk.plumb.toFixed(2)),
      }, at);
      records.push(cursor);
      if (walk.ocrConfirmed) {
        cursor = await appendRecord(cursor, "CORRECTION", { from: job.misread, to: job.truthLabel }, at);
        records.push(cursor);
      }
      cursor = await appendRecord(
        cursor,
        "CUSTODY",
        { holder: "on-device sample book", transmitted: false },
        at,
      );
      records.push(cursor);
      const root = await merkleRoot(records.map((r) => r.hash));
      cursor = await appendRecord(
        cursor,
        "SEAL",
        { tier: "Verified by AUCTUM", merkle: root.slice(0, 16), demo: true },
        at,
      );
      records.push(cursor);
      const merkle = await merkleRoot(records.map((r) => r.hash));
      const packet: Packet = {
        id: `pkt-${job.id}-${Date.now()}`,
        jobId: job.id,
        code: job.code,
        address: job.address,
        sealedAt: at,
        merkle,
        records,
        tier: "Verified by AUCTUM",
        squares: sheet.squares,
        areaSqFt: sheet.areaSqFt,
        pitch: job.pitchLabel,
        material: job.material,
        bundles: sheet.bundles,
        atlasFiled: false,
        head: state.head,
        delegate: state.delegate,
        stride: state.stride,
        label: job.truthLabel,
      };
      set({ packets: [packet, ...get().packets], sealing: false, view: "vault" });
      persist(get());
    } catch (error) {
      set({
        sealing: false,
        sealError: error instanceof Error ? error.message : "Seal failed.",
      });
    }
  },
  fileAtlas: (packetId) => {
    set({
      packets: get().packets.map((p) => (p.id === packetId ? { ...p, atlasFiled: true } : p)),
    });
    persist(get());
  },
  setVerifyNote: (note) => set({ verifyNote: note }),
  resetBook: () => {
    if (typeof window !== "undefined") window.localStorage.removeItem(KEY);
    set({ ...initial, hydrated: true, sealing: false, sealError: "", verifyNote: "" });
  },
}));
