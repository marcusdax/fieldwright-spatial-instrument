import { useEffect, useRef, useState } from "react";
import { Check, Layers } from "lucide-react";
import { SURFACE_THEMES, type SurfaceThemeId } from "@/field/surfaces";
import { useField } from "@/field/store";

export function SurfaceSwatchGallery() {
  const surfaceTheme = useField((s) => s.surfaceTheme);
  const setSurfaceTheme = useField((s) => s.setSurfaceTheme);
  const sunlight = useField((s) => s.sunlight);

  return (
    <section className="border border-line bg-paper p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">Instrument Surface Finish</p>
          <p className="mt-0.5 text-xs text-sage">
            Woven archival backgrounds matched to Fieldwright&apos;s drafting paper, sage, teal, and ledger tones.
          </p>
        </div>
        {sunlight && <span className="stamp text-review">Sunlit overrides grain</span>}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {SURFACE_THEMES.map((opt) => {
          const active = surfaceTheme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSurfaceTheme(opt.id)}
              className={`flex items-start gap-2.5 border p-2.5 text-left transition ${
                active ? "border-ink bg-elevated" : "border-line bg-paper hover:border-line-strong"
              }`}
            >
              <span
                className="relative mt-0.5 size-9 shrink-0 border border-line-strong"
                style={{
                  backgroundColor: opt.swatchHex,
                  backgroundImage: opt.textureUrl ? `url("${opt.textureUrl}")` : undefined,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                {active && (
                  <span className="absolute inset-0 flex items-center justify-center bg-ink/40 text-paper">
                    <Check className="size-4" aria-hidden />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-ink">{opt.label}</span>
                <span className="eyebrow block text-[10px]">{opt.tone}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-sage">{opt.description}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SurfaceQuickPicker() {
  const surfaceTheme = useField((s) => s.surfaceTheme);
  const setSurfaceTheme = useField((s) => s.setSurfaceTheme);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const current = SURFACE_THEMES.find((t) => t.id === surfaceTheme) ?? SURFACE_THEMES[0]!;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Change styled surface background (${current.label})`}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-11 items-center gap-1.5 border border-line-strong bg-paper px-2.5 text-xs text-ink whitespace-nowrap"
      >
        <span
          className="size-3.5 shrink-0 border border-ink/40"
          style={{
            backgroundColor: current.swatchHex,
            backgroundImage: current.textureUrl ? `url("${current.textureUrl}")` : undefined,
            backgroundSize: "cover",
          }}
        />
        <Layers className="size-3.5 sm:hidden" aria-hidden />
        <span className="hidden md:inline">{current.label}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose styled background finish"
          className="absolute right-0 top-full z-30 mt-1.5 w-64 border border-ink bg-paper p-2 shadow-lg space-y-1.5"
        >
          <p className="eyebrow px-1 pt-0.5">Surface Finish</p>
          {SURFACE_THEMES.map((opt: { id: SurfaceThemeId; label: string; tone: string; textureUrl: string | null; swatchHex: string }) => {
            const active = opt.id === surfaceTheme;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSurfaceTheme(opt.id);
                  setOpen(false);
                }}
                className={`flex w-full min-h-9 items-center gap-2 border px-2 py-1 text-left text-xs ${
                  active ? "border-ink bg-elevated font-medium text-ink" : "border-transparent hover:border-line-strong text-ink"
                }`}
              >
                <span
                  className="size-5 shrink-0 border border-line-strong"
                  style={{
                    backgroundColor: opt.swatchHex,
                    backgroundImage: opt.textureUrl ? `url("${opt.textureUrl}")` : undefined,
                    backgroundSize: "cover",
                  }}
                />
                <span className="flex-1 truncate">{opt.label}</span>
                <span className="stat text-[10px] text-sage">{opt.tone}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
