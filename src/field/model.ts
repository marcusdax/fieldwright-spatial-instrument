export type HeadId = "structnet" | "obb" | "obm" | "sam2" | "ocr" | "gsplat";
export type DelegateId = "nnapi" | "dsp" | "gpu" | "cpu";
export type ViewId = "ground" | "survey" | "vault" | "atlas" | "brief";

export type PlaneDef = {
  id: string;
  name: string;
  kind: "slope" | "hip" | "deck" | "gable";
  lockAt: number;
  ambiguous: boolean;
  areaSqFt: number;
};

export type FindingDef = {
  id: string;
  planeId: string;
  label: string;
  detail: string;
  showAt: number;
  confidence: number;
  u: number;
  v: number;
};

export type Job = {
  id: string;
  code: string;
  family: string;
  address: string;
  place: string;
  lat: number;
  lon: number;
  pay: number;
  distanceMi: number;
  roofClass: string;
  pitchLabel: string;
  pitchRise: number;
  waste: number;
  material: string;
  bundlesPerSquare: number;
  ridgeLf: number;
  hipLf: number;
  eaveLf: number;
  overhangFt: number;
  storyFt: number;
  needsMerge: boolean;
  frameTarget: number;
  misread: string;
  truthLabel: string;
  planes: PlaneDef[];
  findings: FindingDef[];
  footprint: { w: number; d: number };
  ridgeInset: number;
  storm: string;
  map: { x: number; y: number };
  structure: string;
};

export type Walk = {
  frames: number;
  merged: boolean;
  ocrConfirmed: boolean;
  scaleFt: number | null;
  sam: { planeId: string; u: number; v: number }[];
  plumb: number;
};

export type Fix = {
  mode: "none" | "gnss" | "manual";
  lat?: number;
  lon?: number;
  accuracyM?: number;
};

export type LivePlane = PlaneDef & {
  locked: boolean;
  confidence: number;
  visible: boolean;
};

export type LiveFinding = FindingDef & { confidence: number; visible: boolean };

export type Takeoff = {
  calibrated: boolean;
  ratio: number;
  areaSqFt: number;
  squares: number;
  orderSquares: number;
  waste: number;
  bundles: number | null;
  ridgeLf: number;
  hipLf: number;
  eaveLf: number;
  pitchDeg: number;
  material: string;
};

export type Rig = {
  inferMs: number;
  thermal: number;
  captureFps: number;
  inferEvery: number;
  dropped: number;
  queue: number;
  normalConsistency: number;
  blur: number;
};

export const HEADS: { id: HeadId; short: string; name: string; cite: string; ms: number; heat: number }[] = [
  { id: "structnet", short: "Planes", name: "RoofStructNet", cite: "Wang et al., Expert Systems with Applications, 2026", ms: 34, heat: 1 },
  { id: "obb", short: "Edges", name: "YOLOv8-OBB", cite: "Mei, Bulatov, Iwaszczuk, VISAPP 2025", ms: 22, heat: 0.86 },
  { id: "obm", short: "Footprint", name: "OBMv2", cite: "Li et al., Hugging Face papers 2408.08645", ms: 29, heat: 0.94 },
  { id: "sam2", short: "Prompt", name: "SAM 2", cite: "APERTURE adapter · facebookresearch/sam2", ms: 48, heat: 1.18 },
  { id: "ocr", short: "Stamp", name: "PaddleOCR", cite: "APERTURE adapter · PaddleOCR", ms: 16, heat: 0.62 },
  { id: "gsplat", short: "Splats", name: "LiDAR-assist 3DGS", cite: "npj Heritage Science, 18 Nov 2026", ms: 61, heat: 1.32 },
];

export const DELEGATES: { id: DelegateId; label: string; cost: number; thermal: number; note: string }[] = [
  { id: "dsp", label: "DSP", cost: 0.58, thermal: 0.28, note: "Hexagon-class. Lowest heat." },
  { id: "nnapi", label: "NNAPI", cost: 0.52, thermal: 0.36, note: "Vendor NPU. Fastest seal path." },
  { id: "gpu", label: "GPU", cost: 0.74, thermal: 0.51, note: "OpenGL ES / Vulkan compute." },
  { id: "cpu", label: "CPU", cost: 1.65, thermal: 0.73, note: "XNNPACK fallback. Widens stride." },
];

export const JOBS: Job[] = [
  {
    id: "fw-1841",
    code: "FW-1841",
    family: "Hail sweep",
    address: "1200 W Euless Blvd",
    place: "Euless, Texas",
    lat: 32.8371,
    lon: -97.0942,
    pay: 186,
    distanceMi: 1.4,
    roofClass: "Hip · architectural asphalt",
    pitchLabel: "6:12",
    pitchRise: 6,
    waste: 0.12,
    material: "Architectural asphalt",
    bundlesPerSquare: 3,
    ridgeLf: 22,
    hipLf: 48,
    eaveLf: 132,
    overhangFt: 1.25,
    storyFt: 9.6,
    needsMerge: true,
    frameTarget: 7,
    misread: "GAF Timberline HD2",
    truthLabel: "GAF Timberline HDZ",
    footprint: { w: 42, d: 28 },
    ridgeInset: 12,
    storm: "Demo cell EW-14 · 1.25 in hail · sample book, not a live NWS product",
    map: { x: 0.34, y: 0.42 },
    structure: "Eave fascia sight. No wall crack called.",
    planes: [
      { id: "n", name: "North slope", kind: "slope", lockAt: 2, ambiguous: false, areaSqFt: 548 },
      { id: "s", name: "South slope", kind: "slope", lockAt: 3, ambiguous: false, areaSqFt: 548 },
      { id: "e", name: "East hip", kind: "hip", lockAt: 4, ambiguous: false, areaSqFt: 142 },
      { id: "w", name: "West hip", kind: "hip", lockAt: 5, ambiguous: false, areaSqFt: 138 },
      { id: "ghost", name: "False valley", kind: "hip", lockAt: 4, ambiguous: true, areaSqFt: 0 },
    ],
    findings: [
      {
        id: "f1",
        planeId: "n",
        label: "Hail bruise field",
        detail: "Granule loss, consistent strike density. Not a substitute for a test square.",
        showAt: 3,
        confidence: 0.86,
        u: 0.46,
        v: 0.42,
      },
      {
        id: "f2",
        planeId: "w",
        label: "Lifted step flashing",
        detail: "West hip against the chimney chase. Wind or impact, not settled.",
        showAt: 5,
        confidence: 0.71,
        u: 0.62,
        v: 0.48,
      },
    ],
  },
  {
    id: "fw-1842",
    code: "FW-1842",
    family: "Low-slope survey",
    address: "1100 W Airport Fwy",
    place: "Euless, Texas",
    lat: 32.8294,
    lon: -97.1018,
    pay: 164,
    distanceMi: 2.1,
    roofClass: "Low slope · TPO",
    pitchLabel: "1/4:12",
    pitchRise: 0.25,
    waste: 0.06,
    material: "60-mil TPO",
    bundlesPerSquare: 0,
    ridgeLf: 0,
    hipLf: 0,
    eaveLf: 210,
    overhangFt: 0.4,
    storyFt: 18,
    needsMerge: false,
    frameTarget: 6,
    misread: "Carlisle Sure-Weld 60",
    truthLabel: "Carlisle Sure-Weld 60-mil",
    footprint: { w: 78, d: 46 },
    ridgeInset: 0,
    storm: "Ponding after the same demo cell. No hail bruise on membrane.",
    map: { x: 0.62, y: 0.7 },
    structure: "North parapet out of plumb toward the deck.",
    planes: [{ id: "deck", name: "Membrane deck", kind: "deck", lockAt: 2, ambiguous: false, areaSqFt: 3590 }],
    findings: [
      {
        id: "p1",
        planeId: "deck",
        label: "Ponding basin",
        detail: "Standing water stain inside the drain sump. Slope below 1/4:12 locally.",
        showAt: 3,
        confidence: 0.9,
        u: 0.58,
        v: 0.55,
      },
      {
        id: "p2",
        planeId: "deck",
        label: "Open lap",
        detail: "Probe-confirmed fishmouth on the west lap. SAM prompt tightens the mask.",
        showAt: 4,
        confidence: 0.74,
        u: 0.22,
        v: 0.4,
      },
    ],
  },
  {
    id: "fw-1847",
    code: "FW-1847",
    family: "Ridge-cap loss",
    address: "500 S Industrial Blvd",
    place: "Euless, Texas",
    lat: 32.8216,
    lon: -97.0784,
    pay: 96,
    distanceMi: 3.3,
    roofClass: "Gable · 3-tab",
    pitchLabel: "8:12",
    pitchRise: 8,
    waste: 0.08,
    material: "3-tab asphalt",
    bundlesPerSquare: 3,
    ridgeLf: 36,
    hipLf: 0,
    eaveLf: 108,
    overhangFt: 1,
    storyFt: 8.4,
    needsMerge: false,
    frameTarget: 6,
    misread: "Owens Corning Supreme",
    truthLabel: "Owens Corning Supreme 3-tab",
    footprint: { w: 36, d: 24 },
    ridgeInset: 0,
    storm: "Ridge cap missing on the west third. Field otherwise seated.",
    map: { x: 0.72, y: 0.28 },
    structure: "Gable end plumb within a quarter inch at the sight.",
    planes: [
      { id: "n", name: "North slope", kind: "slope", lockAt: 2, ambiguous: false, areaSqFt: 519 },
      { id: "s", name: "South slope", kind: "gable", lockAt: 3, ambiguous: false, areaSqFt: 519 },
    ],
    findings: [
      {
        id: "r1",
        planeId: "n",
        label: "Missing ridge cap",
        detail: "Underlayment exposed along 11 ft of ridge. Edge-first OBB holds the line.",
        showAt: 3,
        confidence: 0.93,
        u: 0.3,
        v: 0.92,
      },
    ],
  },
];

export function emptyWalk(): Walk {
  return { frames: 0, merged: false, ocrConfirmed: false, scaleFt: null, sam: [], plumb: 0.35 };
}

export function jobById(id: string): Job {
  return JOBS.find((j) => j.id === id) ?? JOBS[0]!;
}

export function scaleRatio(job: Job, walk: Walk): number {
  if (walk.scaleFt == null) return 1;
  return walk.scaleFt / job.storyFt;
}

export function livePlanes(job: Job, walk: Walk): LivePlane[] {
  return job.planes
    .filter((p) => !(p.ambiguous && walk.merged))
    .map((p) => {
      const locked = walk.frames >= p.lockAt && !(p.ambiguous && !walk.merged);
      let confidence = Math.min(0.62, 0.18 + walk.frames * 0.08);
      if (walk.frames >= p.lockAt) {
        confidence = Math.min(0.97, 0.78 + (walk.frames - p.lockAt) * 0.04);
      }
      if (p.ambiguous && !walk.merged) confidence = 0.41;
      if (p.id === "e" && job.needsMerge && !walk.merged && walk.frames >= 4) confidence = 0.55;
      const prompted = walk.sam.some((s) => s.planeId === p.id);
      if (prompted && locked) confidence = Math.min(0.98, confidence + 0.04);
      return { ...p, locked, confidence, visible: walk.frames >= Math.max(1, p.lockAt - 1) || walk.frames >= 1 };
    });
}

export function liveFindings(job: Job, walk: Walk): LiveFinding[] {
  return job.findings.map((f) => {
    const prompted = walk.sam.some((s) => s.planeId === f.planeId);
    const confidence = Math.min(0.98, f.confidence + (prompted ? 0.05 : 0));
    return { ...f, confidence, visible: walk.frames >= f.showAt };
  });
}

export function pitchDeg(job: Job): number {
  return (Math.atan(job.pitchRise / 12) * 180) / Math.PI;
}

export function takeoff(job: Job, walk: Walk): Takeoff {
  const planes = livePlanes(job, walk).filter((p) => p.locked && !p.ambiguous);
  const areaNominal = planes.reduce((sum, p) => sum + p.areaSqFt, 0);
  const ratio = scaleRatio(job, walk);
  const area = areaNominal * ratio * ratio;
  const squares = area / 100;
  const orderSquares = squares * (1 + job.waste);
  return {
    calibrated: walk.scaleFt != null,
    ratio,
    areaSqFt: area,
    squares,
    orderSquares,
    waste: job.waste,
    bundles: job.bundlesPerSquare > 0 ? Math.ceil(orderSquares * job.bundlesPerSquare) : null,
    ridgeLf: job.ridgeLf * ratio,
    hipLf: job.needsMerge && !walk.merged ? 0 : job.hipLf * ratio,
    eaveLf: job.eaveLf * ratio,
    pitchDeg: pitchDeg(job),
    material: job.material,
  };
}

export function rig(head: HeadId, delegate: DelegateId, stride: 1 | 2 | 4, frames: number): Rig {
  const h = HEADS.find((x) => x.id === head) ?? HEADS[0]!;
  const d = DELEGATES.find((x) => x.id === delegate) ?? DELEGATES[0]!;
  const inferMs = Math.round(h.ms * d.cost * (stride === 1 ? 1 : stride === 2 ? 1.12 : 1.24));
  let thermal = d.thermal * h.heat * (1 / stride) * 1.15;
  thermal = Math.max(0.12, Math.min(0.96, thermal));
  const captureFps = thermal > 0.66 ? 18 : 30;
  const dropped = 30 - captureFps;
  const queue = stride === 1 && thermal > 0.6 ? 3 : stride === 1 ? 1 : 0;
  const normalConsistency = Math.min(0.96, 0.48 + frames * 0.07);
  const blur = Math.min(0.97, 0.35 + frames * 0.09);
  return { inferMs, thermal, captureFps, inferEvery: stride, dropped, queue, normalConsistency, blur };
}

export type Gate = { id: string; label: string; detail: string; ok: boolean; flag?: boolean };

export function gates(job: Job, walk: Walk, consented: boolean, fix: Fix): Gate[] {
  const r = rig("structnet", "nnapi", 2, walk.frames);
  const conflict = job.needsMerge && !walk.merged && walk.frames >= 4;
  return [
    {
      id: "consent",
      label: "Consent",
      detail: consented ? "Scope recorded. Faces and plates are not kept." : "Required before a frame is kept.",
      ok: consented,
    },
    {
      id: "frames",
      label: "Keyframes",
      detail: `${walk.frames} of ${job.frameTarget} kept. Sparse cloud only.`,
      ok: walk.frames >= job.frameTarget,
    },
    {
      id: "topo",
      label: "Topology",
      detail: !job.needsMerge
        ? "No hip/valley conflict on this roof class."
        : walk.merged
          ? "ST-CoMerge dropped the false valley."
          : walk.frames >= 4
            ? "East hip fights a false valley."
            : "Conflict appears after the east pass.",
      ok: !job.needsMerge || walk.merged,
      flag: conflict,
    },
    {
      id: "label",
      label: "Label",
      detail: walk.ocrConfirmed ? job.truthLabel : `Reader offers “${job.misread}”.`,
      ok: walk.ocrConfirmed,
    },
    {
      id: "scale",
      label: "Scale",
      detail:
        walk.scaleFt == null
          ? `Monocular. Suggested eave ${job.storyFt.toFixed(1)} ft.`
          : `Eave reference ${walk.scaleFt.toFixed(1)} ft.`,
      ok: walk.scaleFt != null,
    },
    {
      id: "site",
      label: "Site",
      detail:
        fix.mode === "gnss"
          ? `GNSS ±${Math.round(fix.accuracyM ?? 0)} m`
          : fix.mode === "manual"
            ? "Manual parcel lock. GNSS refused or unavailable."
            : "No site fix yet.",
      ok: fix.mode !== "none",
    },
    {
      id: "normals",
      label: "Normals",
      detail: `Cross-view consistency ${r.normalConsistency.toFixed(2)}. Gate 0.85.`,
      ok: r.normalConsistency >= 0.85,
    },
    {
      id: "blur",
      label: "Sharpness",
      detail: `Frame quality ${r.blur.toFixed(2)}. Gate 0.75.`,
      ok: r.blur >= 0.75,
    },
  ];
}

export function nextBlockers(list: Gate[]): string[] {
  return list.filter((g) => !g.ok).map((g) => g.label);
}

export function tierName(sealed: boolean, consented: boolean, frames: number): string {
  if (sealed) return "Verified by AUCTUM";
  if (consented && frames > 0) return "Field captured";
  if (consented) return "Consented";
  return "Reported";
}

export function money(n: number): string {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

export function feet(n: number): string {
  return `${n.toFixed(n >= 20 ? 0 : 1)} ft`;
}
