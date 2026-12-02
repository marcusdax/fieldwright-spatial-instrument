import { useEffect, useRef } from "react";
import { JOBS, type Fix, type Job } from "@/field/model";

const INK = "#17231d";
const SAGE = "#526055";
const PAPER = "#f1f2ea";
const DEEP = "#d5dac6";
const OXBLOOD = "#8c2f22";
const VERIFIED = "#27693b";

export function PlatMap({
  activeId,
  sealedIds,
  fix,
  onPick,
}: {
  activeId: string;
  sealedIds: string[];
  fix: Fix;
  onPick: (id: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pins = useRef<{ id: string; x: number; y: number }[]>([]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w < 2 || h < 2) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgb(23 35 29 / 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= w; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      ctx.fillStyle = DEEP;
      ctx.fillRect(0, h * 0.46, w, 18);
      ctx.fillRect(w * 0.22, 0, 16, h);
      ctx.fillStyle = SAGE;
      ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
      ctx.fillText("AIRPORT FWY", 12, h * 0.46 - 6);
      ctx.save();
      ctx.translate(w * 0.22 - 6, h - 12);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("EULESS BLVD", 0, 0);
      ctx.restore();

      const parcels = [
        { x: 0.08, y: 0.12, pw: 0.28, ph: 0.26 },
        { x: 0.4, y: 0.14, pw: 0.22, ph: 0.22 },
        { x: 0.66, y: 0.1, pw: 0.26, ph: 0.28 },
        { x: 0.08, y: 0.62, pw: 0.3, ph: 0.26 },
        { x: 0.48, y: 0.58, pw: 0.42, ph: 0.3 },
      ];
      ctx.strokeStyle = "rgb(23 35 29 / 0.28)";
      for (const parcel of parcels) {
        ctx.strokeRect(parcel.x * w, parcel.y * h, parcel.pw * w, parcel.ph * h);
      }

      const next: { id: string; x: number; y: number }[] = [];
      for (const job of JOBS) {
        const x = job.map.x * w;
        const y = job.map.y * h;
        next.push({ id: job.id, x, y });
        const active = job.id === activeId;
        const sealed = sealedIds.includes(job.id);
        ctx.beginPath();
        ctx.arc(x, y, active ? 8 : 5, 0, Math.PI * 2);
        ctx.fillStyle = sealed ? VERIFIED : active ? INK : PAPER;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = sealed ? VERIFIED : active ? INK : OXBLOOD;
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
        ctx.fillText(job.code, x + 12, y + 4);
      }

      if (fix.mode !== "none") {
        ctx.fillStyle = SAGE;
        ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
        const line =
          fix.mode === "gnss"
            ? `OPERATOR  ${fix.lat?.toFixed(5)}, ${fix.lon?.toFixed(5)}`
            : "OPERATOR  MANUAL PARCEL LOCK";
        ctx.fillText(line, 12, h - 14);
      } else {
        ctx.fillStyle = SAGE;
        ctx.font = "500 11px 'IBM Plex Mono', ui-monospace, monospace";
        ctx.fillText("SAMPLE BOOK  ·  EULESS", 12, h - 14);
      }

      ctx.strokeStyle = "rgb(23 35 29 / 0.32)";
      ctx.strokeRect(8, 8, w - 16, h - 16);
      pins.current = next;
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [activeId, sealedIds, fix]);

  return (
    <canvas
      ref={ref}
      className="h-64 w-full bg-paper sm:h-80"
      role="img"
      aria-label="Sample plat of three demonstration parcels in Euless."
      onPointerDown={(event) => {
        const canvas = ref.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        const hit = pins.current.find((pin) => Math.hypot(pin.x - x, pin.y - y) < 28);
        if (hit) onPick(hit.id);
      }}
    />
  );
}

export function parcelLabel(job: Job): string {
  return `${job.address}, ${job.place}`;
}
