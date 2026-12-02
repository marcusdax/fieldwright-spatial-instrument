import { useEffect, useState } from "react";
import { Archive, BookOpen, Landmark, Map, ScanLine } from "lucide-react";
import { verifyChain } from "@/field/chain";
import {
  DELEGATES,
  HEADS,
  JOBS,
  feet,
  gates,
  jobById,
  liveFindings,
  livePlanes,
  money,
  nextBlockers,
  rig,
  takeoff,
  tierName,
  type Fix,
  type ViewId,
} from "@/field/model";
import { useField } from "@/field/store";
import { PlatMap } from "@/components/field/PlatMap";
import { RoofStage } from "@/components/field/RoofStage";

const NAV: { id: ViewId; label: string; icon: typeof Map }[] = [
  { id: "ground", label: "Ground", icon: Map },
  { id: "survey", label: "Survey", icon: ScanLine },
  { id: "vault", label: "Vault", icon: Archive },
  { id: "atlas", label: "Atlas", icon: Landmark },
  { id: "brief", label: "Brief", icon: BookOpen },
];

export function FieldApp() {
  const field = useField();
  useEffect(() => {
    field.hydrate();
  }, [field]);

  const job = jobById(field.activeJobId);
  const walk = field.walks[job.id] ?? {
    frames: 0,
    merged: false,
    ocrConfirmed: false,
    scaleFt: null,
    sam: [],
    plumb: 0.35,
  };
  const fix = field.fixes[job.id] ?? { mode: "none" as const };
  const consented = field.consented.includes(job.id);
  const packet = field.packets.find((item) => item.jobId === job.id);
  const earned = field.packets.reduce((sum, item) => sum + (jobById(item.jobId).pay || 0), 0);

  return (
    <div className="min-h-dvh bg-paper text-ink">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1600px] lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="hidden border-r border-line lg:flex lg:flex-col">
          <Brand />
          <nav className="flex flex-col gap-1 px-3 py-4">
            {NAV.map((item) => (
              <NavButton key={item.id} item={item} active={field.view === item.id} onClick={() => field.setView(item.id)} />
            ))}
          </nav>
          <div className="mt-auto border-t border-line px-4 py-4">
            <p className="eyebrow">Today</p>
            <p className="stat mt-1 text-lg">{money(earned)}</p>
            <p className="mt-1 text-xs text-sage">Demonstration ledger. Not a payout.</p>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-paper px-4 py-3">
            <span className="lg:hidden">
              <Seal className="size-9 text-ink" />
            </span>
            <div className="min-w-0">
              <p className="eyebrow">Odasi · Auctum field</p>
              <h1 className="wordmark text-xl">Fieldwright</h1>
            </div>
            <button
              type="button"
              className="ml-auto inline-flex min-h-11 items-center gap-2 border border-line-strong px-3 text-xs"
              onClick={() => field.setOnline(!field.online)}
            >
              <span className={`size-2 rounded-full ${field.online ? "bg-verified" : "bg-review"}`} />
              <span className="stat">{field.online ? "ONLINE" : "OFFLINE"}</span>
            </button>
          </header>

          <a
            href="/fieldwright-spatial-instrument.zip"
            download="fieldwright-spatial-instrument.zip"
            className="flex min-h-11 items-center justify-between border-b border-line bg-paper-deep px-4 text-sm text-ink"
          >
            <span>Download the source packet</span>
            <span className="stat text-xs">ZIP</span>
          </a>

          <main className="flex-1 px-4 py-4 pb-28 lg:px-6 lg:pb-8">
            {field.view === "ground" && (
              <Ground
                online={field.online}
                activeId={job.id}
                sealedIds={field.packets.map((item) => item.jobId)}
                fix={fix}
                earned={earned}
                onPick={(id) => {
                  if (!field.online) return;
                  field.setJob(id);
                }}
              />
            )}
            {field.view === "survey" && (
              <Survey
                consented={consented}
                sealed={Boolean(packet)}
                sealing={field.sealing}
                sealError={field.sealError}
              />
            )}
            {field.view === "vault" && <Vault />}
            {field.view === "atlas" && <AtlasDesk />}
            {field.view === "brief" && <Brief />}
          </main>
        </div>
      </div>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = field.view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`flex min-h-14 flex-col items-center justify-center gap-1 text-xs ${active ? "text-ink" : "text-sage"}`}
                onClick={() => field.setView(item.id)}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 border-b border-line px-4 py-4">
      <Seal className="size-10 text-ink" />
      <div>
        <p className="eyebrow">Odasi</p>
        <p className="wordmark text-2xl">Fieldwright</p>
      </div>
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-11 items-center gap-3 px-3 text-left text-sm ${active ? "bg-paper-deep text-ink" : "text-sage"}`}
    >
      <Icon className="size-4" strokeWidth={1.5} aria-hidden />
      {item.label}
    </button>
  );
}

function Seal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.4" />
      <path d="M24 9.5 26.2 21.2 24 19.4 21.8 21.2Z M24 38.5 21.8 26.8 24 28.6 26.2 26.8Z M9.5 24 21.2 21.8 19.4 24 21.2 26.2Z M38.5 24 26.8 26.2 28.6 24 26.8 21.8Z" fill="currentColor" />
      <circle cx="24" cy="24" r="1.7" fill="currentColor" />
    </svg>
  );
}

function Ground({
  online,
  activeId,
  sealedIds,
  fix,
  earned,
  onPick,
}: {
  online: boolean;
  activeId: string;
  sealedIds: string[];
  fix: Fix;
  earned: number;
  onPick: (id: string) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
      <section className="border border-line bg-paper">
        <div className="flex items-baseline justify-between gap-3 border-b border-line px-3 py-2">
          <p className="eyebrow">Ground</p>
          <p className="stat text-xs text-sage">Sample book · not live dispatch</p>
        </div>
        <PlatMap activeId={activeId} sealedIds={sealedIds} fix={fix} onPick={onPick} />
      </section>
      <section className="border border-line">
        <div className="flex items-baseline justify-between border-b border-line px-3 py-2">
          <p className="eyebrow">Offers</p>
          <p className="stat text-xs">{money(earned)} sealed</p>
        </div>
        <ul>
          {JOBS.map((job) => {
            const sealed = sealedIds.includes(job.id);
            return (
              <li key={job.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  disabled={!online}
                  onClick={() => onPick(job.id)}
                  className="flex w-full min-h-11 flex-col items-start gap-1 px-3 py-3 text-left disabled:opacity-50"
                >
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span className="stat text-xs">{job.code}</span>
                    <span className="stat text-sm">{money(job.pay)}</span>
                  </span>
                  <span className="wordmark text-lg">{job.family}</span>
                  <span className="text-sm text-sage">
                    {job.address} · {job.distanceMi.toFixed(1)} mi · {job.roofClass}
                  </span>
                  <span className={`stamp ${sealed ? "text-verified" : "text-sage"}`}>{sealed ? "Sealed" : job.pitchLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {!online && <p className="px-3 py-3 text-sm text-sage">Go online to take a parcel. The book stays on this device.</p>}
      </section>
    </div>
  );
}

function Survey({
  consented,
  sealed,
  sealing,
  sealError,
}: {
  consented: boolean;
  sealed: boolean;
  sealing: boolean;
  sealError: string;
}) {
  const field = useField();
  const job = jobById(field.activeJobId);
  const walk = field.walks[job.id]!;
  const fix = field.fixes[job.id] ?? { mode: "none" as const };
  const planes = livePlanes(job, walk);
  const findings = liveFindings(job, walk);
  const gateList = gates(job, walk, consented, fix);
  const sheet = takeoff(job, walk);
  const live = rig(field.head, field.delegate, field.stride, walk.frames);
  const head = HEADS.find((item) => item.id === field.head) ?? HEADS[0]!;
  const [walking, setWalking] = useState(false);
  const [eave, setEave] = useState("");
  const attitude = useAttitude();

  useEffect(() => {
    setWalking(false);
    setEave("");
  }, [job.id]);

  useEffect(() => {
    if (!walking) return;
    const timer = window.setInterval(() => {
      const state = useField.getState();
      const current = jobById(state.activeJobId);
      const steps = state.walks[current.id]?.frames ?? 0;
      if (!state.consented.includes(current.id) || steps >= current.frameTarget) {
        setWalking(false);
        return;
      }
      state.addFrame();
    }, 700);
    return () => window.clearInterval(timer);
  }, [walking]);

  const open = gateList.filter((gate) => !gate.ok);
  const primary = primaryAction({
    consented,
    sealed,
    sealing,
    walking,
    frames: walk.frames,
    target: job.frameTarget,
    openIds: open.map((gate) => gate.id),
    storyFt: job.storyFt,
    grant: field.grantConsent,
    frame: field.addFrame,
    merge: field.mergeTopology,
    label: field.confirmLabel,
    scale: () => field.acceptScale(Number(eave) || job.storyFt),
    site: () => lockSite(field.setFix),
    seal: () => void field.seal(),
    vault: () => field.setView("vault"),
  });

  const roll = attitude.source === "device" ? attitude.roll : null;
  const plumbDelta = roll == null ? walk.plumb : walk.plumb - roll * 0.05;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.75fr)]">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">{job.code} · {job.family}</p>
            <h2 className="wordmark text-2xl">{job.address}</h2>
            <p className="text-sm text-sage">{job.roofClass} · {job.storm}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`stamp min-h-11 ${field.plan ? "" : "bg-ink text-paper"}`} onClick={() => field.setPlan(false)}>
              Iso
            </button>
            <button type="button" className={`stamp min-h-11 ${field.plan ? "bg-ink text-paper" : ""}`} onClick={() => field.setPlan(true)}>
              Plan
            </button>
          </div>
        </div>

        <div className="border border-line">
          <RoofStage
            job={job}
            planes={planes}
            findings={findings}
            walk={walk}
            head={field.head}
            plan={field.plan}
            selected={field.selectedPlane}
            onSelect={field.setSelected}
            onSam={field.addSam}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {HEADS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => field.setHead(item.id)}
              className={`min-h-11 border px-3 text-sm ${field.head === item.id ? "border-ink bg-ink text-paper" : "border-line-strong bg-elevated text-ink"}`}
            >
              {item.short}
            </button>
          ))}
        </div>
        <p className="text-sm text-sage">
          {head.name}. {head.cite}. {field.head === "sam2" ? "Tap a plane to drop a prompt." : field.head === "obb" ? "Edges, not corners, carry the polygon." : field.head === "obm" ? "Dashed ring is the wall footprint inside the eave." : field.head === "gsplat" ? "Splats sit on the deterioration mask." : "Plane graph is the working surface."}
        </p>

        <div className="grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
          <Stat label="Pitch" value={`${job.pitchLabel} · ${sheet.pitchDeg.toFixed(1)}°`} />
          <Stat label={sheet.calibrated ? "Squares" : "Squares, provisional"} value={sheet.squares.toFixed(2)} />
          <Stat label="Infer" value={`${live.inferMs} ms`} />
          <Stat label="Capture" value={`${live.captureFps} fps`} />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <section className="border border-line p-3">
          <p className="eyebrow">Next</p>
          <button
            type="button"
            disabled={primary.disabled}
            onClick={primary.run}
            className="mt-3 min-h-11 w-full bg-ink px-4 text-sm font-medium text-paper disabled:opacity-40"
          >
            {primary.label}
          </button>
          {walk.frames < job.frameTarget && consented && (
            <button
              type="button"
              onClick={() => setWalking((value) => !value)}
              className="mt-2 min-h-11 w-full border border-line-strong bg-elevated px-4 text-sm"
            >
              {walking ? "Stop walk" : "Walk the parcel"}
            </button>
          )}
          {sealError && <p className="mt-2 text-sm text-oxblood">{sealError}</p>}
          {!sealed && open.length > 0 && walk.frames >= job.frameTarget && (
            <p className="mt-2 text-sm text-sage">Still open: {nextBlockers(gateList).join(", ")}.</p>
          )}
          <p className="mt-3 text-xs text-sage">Tier {tierName(sealed, consented, walk.frames)}. Tier is a name. Confidence is a calibration.</p>
        </section>

        <section className="border border-line px-3">
          {gateList.map((gate) => (
            <div key={gate.id} className="flex items-start justify-between gap-3 border-b border-line py-2 last:border-b-0">
              <div>
                <p className="text-sm">{gate.label}</p>
                <p className="text-xs text-sage">{gate.detail}</p>
              </div>
              <span className={`stamp ${gate.flag ? "text-oxblood" : gate.ok ? "text-verified" : "text-review"}`}>
                {gate.flag ? "Flagged" : gate.ok ? "Pass" : "Open"}
              </span>
            </div>
          ))}
        </section>

        <section className="border border-line p-3">
          <p className="eyebrow">Corrections</p>
          <p className="mt-2 text-sm">
            Reader: <span className="stat">{walk.ocrConfirmed ? job.truthLabel : job.misread}</span>
          </p>
          {!walk.ocrConfirmed && (
            <button type="button" className="mt-2 min-h-11 w-full border border-line-strong px-3 text-sm" onClick={field.confirmLabel}>
              Correct to {job.truthLabel}
            </button>
          )}
          <label className="mt-3 block text-sm" htmlFor="eave">
            Eave reference, feet
            <input
              id="eave"
              inputMode="decimal"
              value={eave}
              placeholder={job.storyFt.toFixed(1)}
              onChange={(event) => setEave(event.target.value)}
              className="mt-1 min-h-11 w-full border border-line-strong bg-paper px-3 text-base"
            />
          </label>
          <button
            type="button"
            className="mt-2 min-h-11 w-full border border-line-strong px-3 text-sm"
            onClick={() => field.acceptScale(Number(eave) || job.storyFt)}
          >
            {walk.scaleFt == null ? "Lock scale" : `Scale locked at ${walk.scaleFt.toFixed(1)} ft`}
          </button>
          <button type="button" className="mt-2 min-h-11 w-full border border-line-strong px-3 text-sm" onClick={() => lockSite(field.setFix)}>
            {fix.mode === "none" ? "Lock site" : fix.mode === "gnss" ? "Refresh GNSS" : "Site locked manually"}
          </button>
          {job.needsMerge && !walk.merged && (
            <button
              type="button"
              disabled={walk.frames < 4}
              className="mt-2 min-h-11 w-full border border-oxblood px-3 text-sm text-oxblood disabled:opacity-40"
              onClick={field.mergeTopology}
            >
              Run ST-CoMerge
            </button>
          )}
        </section>

        <section className="border border-line">
          <div className="border-b border-line px-3 py-2">
            <p className="eyebrow">Planes</p>
          </div>
          <ul>
            {planes
              .filter((plane) => !plane.ambiguous || walk.frames >= 4)
              .map((plane) => (
              <li key={plane.id}>
                <button
                  type="button"
                  onClick={() => field.setSelected(plane.id)}
                  className={`flex w-full min-h-11 items-center justify-between gap-3 px-3 py-2 text-left ${field.selectedPlane === plane.id ? "bg-paper-deep" : ""}`}
                >
                  <span>
                    <span className="block text-sm">{plane.name}</span>
                    <span className="text-xs text-sage">{plane.locked ? `${plane.areaSqFt} sq ft nominal` : "Not locked"}</span>
                  </span>
                  <span className="stat text-xs">{plane.confidence.toFixed(2)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="border border-line p-3">
          <p className="eyebrow">Structure sight</p>
          <p className="mt-2 text-sm text-sage">{job.structure}</p>
          <label className="mt-3 block text-sm" htmlFor="plumb">
            Sighted lean, degrees
            <input
              id="plumb"
              type="range"
              min={-2}
              max={2}
              step={0.05}
              value={walk.plumb}
              onChange={(event) => field.setPlumb(Number(event.target.value))}
              className="mt-2 w-full"
            />
          </label>
          <p className="stat mt-2 text-sm">
            {plumbDelta.toFixed(2)}° {roll == null ? "from the sight alone" : `after phone roll ${roll.toFixed(1)}°`}
          </p>
          {attitude.needsGesture && (
            <button type="button" className="mt-2 min-h-11 w-full border border-line-strong text-sm" onClick={() => void attitude.arm()}>
              Arm phone attitude
            </button>
          )}
        </section>

        <section className="border border-line p-3">
          <p className="eyebrow">Capture budget</p>
          <p className="mt-2 text-sm text-sage">
            Inference stays off the camera thread. Stride {live.inferEvery} keeps every {live.inferEvery === 1 ? "frame" : `${live.inferEvery}th frame`}. Thermal {live.thermal.toFixed(2)}. Dropped {live.dropped}. Queue {live.queue}.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DELEGATES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => field.setDelegate(item.id)}
                className={`min-h-11 border px-3 text-sm ${field.delegate === item.id ? "border-ink bg-ink text-paper" : "border-line-strong"}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-sage">{DELEGATES.find((item) => item.id === field.delegate)?.note}</p>
          <div className="mt-3 flex gap-2">
            {([1, 2, 4] as const).map((stride) => (
              <button
                key={stride}
                type="button"
                onClick={() => field.setStride(stride)}
                className={`min-h-11 flex-1 border text-sm ${field.stride === stride ? "border-ink bg-ink text-paper" : "border-line-strong"}`}
              >
                1/{stride}
              </button>
            ))}
          </div>
          {live.thermal > 0.6 && (
            <p className="mt-2 text-sm text-review">Widen the stride. The capture thread should drop frames before the queue cooks the device.</p>
          )}
        </section>

        {findings.some((finding) => finding.visible) && (
          <section className="border border-line px-3">
            <p className="eyebrow py-2">Condition</p>
            {findings.filter((finding) => finding.visible).map((finding) => (
              <div key={finding.id} className="border-t border-line py-2">
                <p className="text-sm">{finding.label}</p>
                <p className="text-xs text-sage">{finding.detail}</p>
                <p className="stat mt-1 text-xs">{finding.confidence.toFixed(2)} calibrated</p>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}

function primaryAction(input: {
  consented: boolean;
  sealed: boolean;
  sealing: boolean;
  walking: boolean;
  frames: number;
  target: number;
  openIds: string[];
  storyFt: number;
  grant: () => void;
  frame: () => void;
  merge: () => void;
  label: () => void;
  scale: () => void;
  site: () => void;
  seal: () => void;
  vault: () => void;
}): { label: string; disabled: boolean; run: () => void } {
  if (input.sealed) return { label: "Open vault", disabled: false, run: input.vault };
  if (!input.consented) return { label: "Record consent", disabled: false, run: input.grant };
  if (input.frames < input.target) {
    return { label: input.walking ? "Recording walk" : "Record keyframe", disabled: false, run: input.frame };
  }
  if (input.openIds.includes("topo")) return { label: "Run ST-CoMerge", disabled: false, run: input.merge };
  if (input.openIds.includes("label")) return { label: "Confirm label", disabled: false, run: input.label };
  if (input.openIds.includes("scale")) return { label: `Accept ${input.storyFt.toFixed(1)} ft eave`, disabled: false, run: input.scale };
  if (input.openIds.includes("site")) return { label: "Lock site", disabled: false, run: input.site };
  if (input.openIds.length > 0) return { label: "Keep walking", disabled: true, run: input.frame };
  return { label: input.sealing ? "Sealing" : "Seal packet", disabled: input.sealing, run: input.seal };
}

function lockSite(setFix: (fix: Fix) => void) {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    setFix({ mode: "manual" });
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) =>
      setFix({
        mode: "gnss",
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracyM: pos.coords.accuracy,
      }),
    () => setFix({ mode: "manual" }),
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 },
  );
}

function useAttitude() {
  const [roll, setRoll] = useState(0);
  const [source, setSource] = useState<"device" | "none">("none");
  const [needsGesture, setNeedsGesture] = useState(false);

  useEffect(() => {
    const ctor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<PermissionState | string>;
    };
    if (typeof ctor?.requestPermission === "function") setNeedsGesture(true);
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.gamma == null) return;
      setRoll(event.gamma);
      setSource("device");
    };
    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, []);

  return {
    roll,
    source,
    needsGesture,
    arm: async () => {
      const ctor = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>;
      };
      if (ctor.requestPermission) {
        const result = await ctor.requestPermission();
        if (result !== "granted") return;
      }
      setNeedsGesture(false);
    },
  };
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-paper px-3 py-2">
      <p className="eyebrow">{label}</p>
      <p className="stat mt-1 text-sm">{value}</p>
    </div>
  );
}

function Vault() {
  const field = useField();
  const [openId, setOpenId] = useState<string | null>(field.packets[0]?.id ?? null);
  const [note, setNote] = useState("");

  return (
    <section>
      <p className="eyebrow">Vault</p>
      <h2 className="wordmark mt-1 text-3xl">Sealed packets</h2>
      <p className="mt-2 max-w-xl text-sm text-sage">
        SHA-256 chain, RFC-style Merkle over the record hashes. A seal can be questioned. A record is not rewritten.
      </p>
      {field.packets.length === 0 ? (
        <p className="mt-6 border border-line px-3 py-6 text-sm">Nothing sealed. A survey has to clear every gate first.</p>
      ) : (
        <ul className="mt-4 border border-line">
          {field.packets.map((packet) => {
            const open = openId === packet.id;
            return (
              <li key={packet.id} className="border-b border-line last:border-b-0">
                <button type="button" className="flex w-full min-h-11 flex-col items-start gap-1 px-3 py-3 text-left" onClick={() => setOpenId(open ? null : packet.id)}>
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span className="stat text-xs">{packet.code}</span>
                    <span className="stamp text-verified">{packet.tier}</span>
                  </span>
                  <span className="wordmark text-xl">{packet.address}</span>
                  <span className="stat text-xs text-sage break-all">{packet.merkle}</span>
                </button>
                {open && (
                  <div className="border-t border-line px-3 py-3">
                    <p className="text-sm">
                      {packet.squares.toFixed(2)} squares · {packet.pitch} · {packet.material}
                    </p>
                    <ol className="mt-3">
                      {packet.records.map((record) => (
                        <li key={record.seq} className="border-t border-line py-2">
                          <p className="stat text-xs">
                            {record.seq} {record.kind}
                          </p>
                          <p className="stat text-xs break-all text-sage">{record.hash}</p>
                        </li>
                      ))}
                    </ol>
                    <button
                      type="button"
                      className="mt-3 min-h-11 w-full border border-ink px-3 text-sm"
                      onClick={() => {
                        void verifyChain(packet.records).then((result) => setNote(`${packet.code}: ${result.reason}`));
                      }}
                    >
                      Verify chain
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {note && <p className="mt-3 text-sm">{note}</p>}
      {field.verifyNote && <p className="mt-2 text-sm text-sage">{field.verifyNote}</p>}
    </section>
  );
}

function AtlasDesk() {
  const field = useField();
  const job = jobById(field.activeJobId);
  const walk = field.walks[job.id]!;
  const sheet = takeoff(job, walk);
  const packet = field.packets.find((item) => item.jobId === job.id);

  const rows = [
    ["Roof class", job.roofClass],
    ["Pitch", `${job.pitchLabel} · ${sheet.pitchDeg.toFixed(1)}°`],
    ["Area", sheet.calibrated ? `${Math.round(sheet.areaSqFt)} sq ft` : `${Math.round(sheet.areaSqFt)} sq ft provisional`],
    ["Squares", sheet.squares.toFixed(2)],
    ["Waste", `${Math.round(sheet.waste * 100)}%`],
    ["Order", `${sheet.orderSquares.toFixed(2)} squares`],
    ["Bundles", sheet.bundles == null ? "Membrane, not bundled" : String(sheet.bundles)],
    ["Ridge", feet(sheet.ridgeLf)],
    ["Hip", feet(sheet.hipLf)],
    ["Eave", feet(sheet.eaveLf)],
    ["Label", walk.ocrConfirmed ? job.truthLabel : "Unconfirmed"],
    ["Storm note", job.storm],
  ];

  return (
    <section>
      <p className="eyebrow">Atlas desk</p>
      <h2 className="wordmark mt-1 text-3xl">Takeoff</h2>
      <p className="mt-2 max-w-xl text-sm text-sage">
        Same hairline dossier the Atlas estimate desk expects. This files a draft. It is not a bid and it does not leave the device.
      </p>
      <div className="mt-4 border border-line">
        <div className="border-b border-line bg-paper-warm px-3 py-3">
          <p className="stat text-xs">{job.code}</p>
          <p className="wordmark text-2xl">{job.address}</p>
          <p className="text-sm text-sage">{job.place}</p>
        </div>
        <table className="w-full text-left text-sm">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-line last:border-b-0">
                <th className="w-28 px-3 py-2 text-xs font-medium text-sage">{label}</th>
                <td className="px-3 py-2">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-oxblood bg-paper px-3 py-3">
          {packet ? (
            <>
              <p className="stat text-xs break-all">Seal {packet.merkle.slice(0, 24)}</p>
              <button
                type="button"
                disabled={packet.atlasFiled}
                onClick={() => field.fileAtlas(packet.id)}
                className="mt-3 min-h-11 w-full bg-ink px-3 text-sm text-paper disabled:opacity-50"
              >
                {packet.atlasFiled ? "Filed on the Atlas desk" : "File Atlas draft"}
              </button>
            </>
          ) : (
            <p className="text-sm text-sage">Seal the packet before it can sit on the Atlas desk.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Brief() {
  const field = useField();
  const live = rig(field.head, field.delegate, field.stride, field.walks[field.activeJobId]?.frames ?? 0);
  return (
    <section className="max-w-3xl">
      <p className="eyebrow">Brief</p>
      <h2 className="wordmark mt-1 text-3xl">What this instrument will and will not do</h2>
      <div className="mt-4 space-y-3 text-sm">
        <p>Fieldwright still sells defensible evidence, not a ride. Consent, then frames, then a hash chain. Money and the record stay separate. This sample book does not transmit video, faces, plates, or a live payment.</p>
        <p>The spatial pass is for roof and structure work that used to be a flat photo set. A walk keeps keyframes and a pose trail. Planes, edges, footprint, a promptable mask, a material stamp, and a splat field are heads on one capture budget. The camera thread targets 30 fps and drops to 18 when the thermal estimate crosses 0.66. Inference runs every {live.inferEvery} frame at {live.inferMs} ms on {field.delegate.toUpperCase()}.</p>
        <p>On the Android rig this maps to CameraX <span className="stat">STRATEGY_KEEP_ONLY_LATEST</span>, a dedicated inference dispatcher, NNAPI or a DSP delegate with a CPU fallback, and a stride that widens when the skin temperature rises. INT8 is the default. A full model is not shipped in this preview.</p>
      </div>

      <h3 className="wordmark mt-8 text-xl">Where the functions came from</h3>
      <ul className="mt-3 space-y-3 text-sm">
        {SOURCES.map((source) => (
          <li key={source.href} className="border-t border-line pt-3">
            <a className="underline decoration-line-strong underline-offset-2" href={source.href}>
              {source.title}
            </a>
            <p className="mt-1 text-sage">{source.use}</p>
          </li>
        ))}
      </ul>

      <button type="button" className="mt-8 min-h-11 border border-oxblood px-4 text-sm text-oxblood" onClick={field.resetBook}>
        Reset sample book
      </button>
    </section>
  );
}

const SOURCES: { title: string; href: string; use: string }[] = [
  {
    title: "Fieldwright, AUCTUM.atlas, APERTURE",
    href: "https://github.com/marcusdax/fieldwright",
    use: "Consent ledger, SHA-256 chain, seal gates, and the Atlas parchment desk. APERTURE supplies the adapter list: SAM 2, PaddleOCR, RF-DETR, footprints, STAC.",
  },
  {
    title: "RoofStructNet",
    href: "https://www.sciencedirect.com/science/article/abs/pii/S0957417426023006",
    use: "Plane graph and ST-CoMerge. The false valley on the hip job is the ambiguity that merge is there to kill.",
  },
  {
    title: "YOLOv8-OBB roof edges",
    href: "https://www.scitepress.org/PublicationsDetail.aspx?ID=NYOXlrY/EKU=&t=1",
    use: "Polygonize from edges, not corners. The Edges head strokes eaves before it trusts a vertex.",
  },
  {
    title: "OBMv2 footprints",
    href: "https://huggingface.co/papers/2408.08645",
    use: "Off-nadir roof mask versus wall footprint. The dashed ring is the overhang offset.",
  },
  {
    title: "In-browser footprint nets",
    href: "https://huggingface.co/geobase/building-footprint-segmentation",
    use: "Quantized U-Net class of model for an on-device or in-browser footprint, with HRNet-W32 as the high-resolution alternative.",
  },
  {
    title: "SAViT-NeRF",
    href: "https://www.nature.com/articles/s41598-026-72619-3",
    use: "Cross-view normal consistency is a seal gate. Geometry has to agree with itself before the packet closes.",
  },
  {
    title: "LiDAR-assisted 3D Gaussian splatting",
    href: "https://www.nature.com/articles/s40494-026-03090-6",
    use: "Project a 2D deterioration mask into a splat field. Moisture and cracks transfer; the mask stays the evidence.",
  },
  {
    title: "Multimodal AR roof types",
    href: "https://www.mdpi.com/2076-3417/15/3/1330",
    use: "Class the roof while the pose is live: hip, gable, or low slope, not a label typed after the fact.",
  },
  {
    title: "K-Dense",
    href: "https://www.k-dense.ai/",
    use: "Used as the research desk, not a runtime. The heads above are the methods that survived a pass across Nature, Hugging Face, and the vision proceedings.",
  },
];
