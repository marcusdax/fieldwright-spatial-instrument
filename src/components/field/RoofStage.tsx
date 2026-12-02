import { useEffect, useRef } from "react";
import type { HeadId, Job, LiveFinding, LivePlane, Walk } from "@/field/model";

type Xyz = [number, number, number];
type Pt = [number, number];

const INK = "#17231d";
const SAGE = "#526055";
const PAPER = "#f1f2ea";
const WARM = "#e9e2d6";
const OXBLOOD = "#8c2f22";
const REVIEW = "#7e5415";
const VERIFIED = "#27693b";
const TEAL = "#1a6666";

type Hit = { id: string; pts: Pt[] };

export function RoofStage({
  job,
  planes,
  findings,
  walk,
  head,
  plan,
  selected,
  onSelect,
  onSam,
}: {
  job: Job;
  planes: LivePlane[];
  findings: LiveFinding[];
  walk: Walk;
  head: HeadId;
  plan: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onSam: (planeId: string, u: number, v: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<Hit[]>([]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      if (cssW < 2 || cssH < 2) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, cssW, cssH);

      const solids = roofSolids(job);
      const rawOf = (p: Xyz): Pt => (plan ? [p[0], p[1]] : [(p[0] - p[1]) * 0.866, (p[0] + p[1]) * 0.5 - p[2]]);
      const cloud: Pt[] = [];
      for (const solid of solids) for (const p of solid.pts) cloud.push(rawOf(p));
      for (const wall of wallsOf(job)) for (const p of wall) cloud.push(rawOf(p));
      const map = fit(cloud, cssW, cssH, plan ? 46 : 36);

      const nextHits: Hit[] = [];
      const planeById = new Map(planes.map((p) => [p.id, p]));

      if (!plan) {
        for (const wall of wallsOf(job)) {
          trace(ctx, wall.map(rawOf).map(([x, y]) => map(x, y)));
          ctx.fillStyle = WARM;
          ctx.fill();
          ctx.strokeStyle = "rgb(23 35 29 / 0.28)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const order = solids.slice().sort((a, b) => centroidY(a.pts) - centroidY(b.pts));
      for (const solid of order) {
        const live = planeById.get(solid.id);
        if (live && !live.visible && walk.frames > 0) continue;
        if (live?.ambiguous && walk.merged) continue;
        const pts = solid.pts.map(rawOf).map(([x, y]) => map(x, y));
        nextHits.push({ id: solid.id, pts });
        trace(ctx, pts);
        const locked = Boolean(live?.locked);
        const ambiguous = Boolean(live?.ambiguous && !walk.merged);
        const isSel = selected === solid.id;
        if (walk.frames === 0) {
          ctx.fillStyle = "rgb(23 35 29 / 0.03)";
        } else if (ambiguous) {
          ctx.fillStyle = "rgb(140 47 34 / 0.14)";
        } else if (isSel) {
          ctx.fillStyle = "rgb(23 35 29 / 0.12)";
        } else if (locked) {
          ctx.fillStyle = "rgb(39 105 59 / 0.1)";
        } else {
          ctx.fillStyle = "rgb(213 218 198 / 0.65)";
        }
        ctx.fill();
        ctx.setLineDash(ambiguous ? [4, 3] : []);
        ctx.strokeStyle = ambiguous ? OXBLOOD : locked ? VERIFIED : INK;
        ctx.lineWidth = isSel ? 2 : 1;
        ctx.stroke();
        ctx.setLineDash([]);

        if (head === "obb" && locked) {
          ctx.strokeStyle = TEAL;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.85;
          trace(ctx, outset(pts, 3));
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (head === "gsplat") {
          const mark = findings.find((f) => f.planeId === solid.id && f.visible);
          if (mark) paintSplats(ctx, bboxPoint(pts, mark.u, mark.v));
        }

        for (const finding of findings) {
          if (finding.planeId !== solid.id || !finding.visible) continue;
          const [x, y] = bboxPoint(pts, finding.u, finding.v);
          drawTick(ctx, x, y, OXBLOOD);
        }
        for (const sam of walk.sam) {
          if (sam.planeId !== solid.id) continue;
          const [x, y] = bboxPoint(pts, sam.u, sam.v);
          ctx.beginPath();
          ctx.arc(x, y, 11, 0, Math.PI * 2);
          ctx.strokeStyle = TEAL;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (head === "obm") {
        const { w, d } = job.footprint;
        const o = job.overhangFt;
        const ring: Xyz[] = [
          [o, o, job.storyFt],
          [w - o, o, job.storyFt],
          [w - o, d - o, job.storyFt],
          [o, d - o, job.storyFt],
        ];
        const pts = ring.map(rawOf).map(([x, y]) => map(x, y));
        trace(ctx, pts);
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = REVIEW;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      const ghost = planeById.get("ghost");
      if (ghost && ghost.visible && !walk.merged && job.needsMerge) {
        const { w, d } = job.footprint;
        const h = job.storyFt;
        const rz = h + (d / 2) * (job.pitchRise / 12);
        const a = rawOf([w - job.ridgeInset, d / 2, rz]);
        const b = rawOf([w, d * 0.28, h]);
        const pa = map(a[0], a[1]);
        const pb = map(b[0], b[1]);
        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = OXBLOOD;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = OXBLOOD;
        ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
        ctx.fillText("FALSE VALLEY", pb[0] - 86, pb[1] - 6);
      }

      for (let i = 0; i < walk.frames; i += 1) {
        const ang = -Math.PI / 2 + (i / Math.max(job.frameTarget, 1)) * Math.PI * 2;
        const x = cssW * 0.5 + Math.cos(ang) * Math.min(cssW, cssH) * 0.42;
        const y = cssH * 0.5 + Math.sin(ang) * Math.min(cssW, cssH) * 0.36;
        ctx.fillStyle = INK;
        ctx.fillRect(x, y, 4, 4);
      }

      ctx.strokeStyle = "rgb(23 35 29 / 0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(8, 8, cssW - 16, cssH - 16);
      ctx.fillStyle = SAGE;
      ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
      const plate = plan ? "PLATE 03  /  HOMOGRAPHY" : "PLATE 03  /  ISOMETRIC";
      ctx.fillText(plate, 16, 24);
      ctx.fillText(job.code, 16, cssH - 16);
      const label = walk.ocrConfirmed ? job.truthLabel : job.misread;
      if (head === "ocr" || walk.frames > 0) {
        const tw = Math.min(cssW - 32, ctx.measureText(label).width + 16);
        ctx.fillStyle = WARM;
        ctx.fillRect(cssW - tw - 16, 16, tw, 22);
        ctx.strokeStyle = walk.ocrConfirmed ? VERIFIED : REVIEW;
        ctx.strokeRect(cssW - tw - 16, 16, tw, 22);
        ctx.fillStyle = walk.ocrConfirmed ? VERIFIED : REVIEW;
        ctx.fillText(label, cssW - tw - 8, 31);
      }
      if (plan) {
        ctx.fillStyle = INK;
        ctx.fillText("N", cssW - 28, 44);
      }

      hits.current = nextHits;
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [job, planes, findings, walk, head, plan, selected]);

  return (
    <canvas
      ref={ref}
      className="h-72 w-full touch-none bg-paper sm:h-96 lg:h-[32rem]"
      role="img"
      aria-label={`${job.roofClass} survey plate for ${job.address}. ${plan ? "Plan view." : "Isometric view."}`}
      onPointerDown={(event) => {
        const canvas = ref.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const hit = [...hits.current].reverse().find((poly) => inside(x, y, poly.pts));
        if (!hit) return;
        onSelect(hit.id);
        if (head === "sam2") {
          const uv = bboxUv(hit.pts, x, y);
          onSam(hit.id, uv.u, uv.v);
        }
      }}
    />
  );
}

function roofSolids(job: Job): { id: string; pts: Xyz[] }[] {
  const { w, d } = job.footprint;
  const h = job.storyFt;
  const deck = job.planes.some((p) => p.kind === "deck");
  if (deck) {
    const tilt = d * (job.pitchRise / 12);
    return [{ id: "deck", pts: [[0, 0, h], [w, 0, h], [w, d, h + tilt], [0, d, h + tilt]] }];
  }
  const rz = h + (d / 2) * (job.pitchRise / 12);
  const yR = d / 2;
  const x0 = job.ridgeInset;
  const x1 = w - job.ridgeInset;
  const polys: { id: string; pts: Xyz[] }[] = [
    { id: "n", pts: [[0, 0, h], [w, 0, h], [x1, yR, rz], [x0, yR, rz]] },
    { id: "s", pts: [[0, d, h], [w, d, h], [x1, yR, rz], [x0, yR, rz]] },
  ];
  if (job.ridgeInset > 0) {
    polys.push({ id: "e", pts: [[w, 0, h], [w, d, h], [x1, yR, rz]] });
    polys.push({ id: "w", pts: [[0, 0, h], [0, d, h], [x0, yR, rz]] });
  }
  return polys;
}

function wallsOf(job: Job): Xyz[][] {
  const { w, d } = job.footprint;
  const h = job.storyFt;
  if (job.planes.some((p) => p.kind === "deck")) {
    return [[[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]]];
  }
  if (job.ridgeInset === 0) {
    const rz = h + (d / 2) * (job.pitchRise / 12);
    return [
      [[w, 0, 0], [w, d, 0], [w, d, h], [w, d / 2, rz], [w, 0, h]],
      [[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]],
    ];
  }
  return [
    [[0, d, 0], [w, d, 0], [w, d, h], [0, d, h]],
    [[w, 0, 0], [w, d, 0], [w, d, h], [w, 0, h]],
  ];
}

function centroidY(pts: Xyz[]): number {
  return pts.reduce((sum, p) => sum + p[1], 0) / pts.length;
}

function fit(raw: Pt[], w: number, h: number, pad: number) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of raw) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  const s = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
  const ox = (w - bw * s) / 2 - minX * s;
  const oy = (h - bh * s) / 2 - minY * s;
  return (x: number, y: number): Pt => [ox + x * s, oy + y * s];
}

function trace(ctx: CanvasRenderingContext2D, pts: Pt[]) {
  ctx.beginPath();
  const first = pts[0];
  if (!first) return;
  ctx.moveTo(first[0], first[1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
}

function outset(pts: Pt[], px: number): Pt[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * px, y + (dy / len) * px];
  });
}

function bboxPoint(pts: Pt[], u: number, v: number): Pt {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return [minX + u * (maxX - minX), minY + v * (maxY - minY)];
}

function bboxUv(pts: Pt[], x: number, y: number): { u: number; v: number } {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    u: clamp((x - minX) / (maxX - minX || 1)),
    v: clamp((y - minY) / (maxY - minY || 1)),
  };
}

function clamp(n: number): number {
  return Math.max(0.05, Math.min(0.95, n));
}

function drawTick(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.lineTo(x + 5, y);
  ctx.moveTo(x, y - 5);
  ctx.lineTo(x, y + 5);
  ctx.stroke();
}

function paintSplats(ctx: CanvasRenderingContext2D, origin: Pt) {
  const seeds = [
    [0, 0, 10],
    [8, -4, 7],
    [-7, 5, 8],
    [3, 9, 5],
    [-4, -8, 6],
  ] as const;
  for (const [dx, dy, r] of seeds) {
    ctx.beginPath();
    ctx.ellipse(origin[0] + dx, origin[1] + dy, r, r * 0.62, 0.4, 0, Math.PI * 2);
    ctx.fillStyle = "rgb(26 102 102 / 0.28)";
    ctx.fill();
  }
}

function inside(x: number, y: number, pts: Pt[]): boolean {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const pi = pts[i];
    const pj = pts[j];
    if (!pi || !pj) continue;
    const intersect = pi[1] > y !== pj[1] > y && x < ((pj[0] - pi[0]) * (y - pi[1])) / (pj[1] - pi[1] || 1e-6) + pi[0];
    if (intersect) hit = !hit;
  }
  return hit;
}
