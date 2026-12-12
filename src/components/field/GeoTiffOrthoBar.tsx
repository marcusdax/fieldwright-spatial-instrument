import { useRef } from "react";
import { Crosshair, Eye, EyeOff, Layers, MapPinPlus, Sparkles, Trash2, Upload } from "lucide-react";
import type { AerialDefectMarker, DroneOrthoLayer } from "@/field/geotiff";
import { useField } from "@/field/store";

export function GeoTiffOrthoBar({
  onFitOrtho,
  defectPinMode,
  onToggleDefectPinMode,
  selectedDefectId,
  onSelectDefect,
}: {
  onFitOrtho?: (layer: DroneOrthoLayer) => void;
  defectPinMode: boolean;
  onToggleDefectPinMode: () => void;
  selectedDefectId: string | null;
  onSelectDefect: (defect: AerialDefectMarker) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    orthoLayers,
    activeOrthoId,
    orthoVisible,
    orthoOpacity,
    orthoIngesting,
    orthoError,
    ingestOrthoFile,
    loadSampleDroneGeoTiff,
    selectOrthoLayer,
    setOrthoVisible,
    setOrthoOpacity,
    removeOrthoLayer,
  } = useField();

  const activeOrtho = orthoLayers.find((l) => l.id === activeOrthoId) ?? orthoLayers[0] ?? null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const loaded = await ingestOrthoFile(file);
    if (loaded) {
      onFitOrtho?.(loaded);
    }
  };

  const handleLoadSample = async () => {
    const loaded = await loadSampleDroneGeoTiff();
    if (loaded) {
      onFitOrtho?.(loaded);
    }
  };

  return (
    <section
      className="border-t border-line bg-elevated px-3 py-2.5 text-xs"
      aria-label="Drone orthomosaic GeoTIFF controls"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="eyebrow inline-flex items-center gap-1.5 text-ink">
            <Layers className="size-3.5 text-teal" aria-hidden />
            <span>Drone GeoTIFF Ortho</span>
          </span>

          <input
            ref={fileRef}
            type="file"
            accept=".tif,.tiff,image/tiff"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={orthoIngesting}
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-8 items-center gap-1 border border-line-strong bg-paper px-2.5 text-xs font-medium text-ink disabled:opacity-40"
          >
            <Upload className="size-3.5" aria-hidden />
            <span>{orthoIngesting ? "Decoding GeoTIFF..." : "Ingest GeoTIFF (.tif)"}</span>
          </button>

          <button
            type="button"
            disabled={orthoIngesting}
            onClick={() => void handleLoadSample()}
            className="inline-flex min-h-8 items-center gap-1 border border-teal bg-paper px-2.5 text-xs font-medium text-teal disabled:opacity-40"
          >
            <Sparkles className="size-3.5" aria-hidden />
            <span>Sample Drone .tif</span>
          </button>
        </div>

        {activeOrtho && (
          <div className="flex flex-wrap items-center gap-1.5">
            {orthoLayers.length > 1 && (
              <label className="sr-only" htmlFor="ortho-layer-select">
                Select orthomosaic layer
              </label>
            )}
            {orthoLayers.length > 1 && (
              <select
                id="ortho-layer-select"
                value={activeOrtho.id}
                onChange={(e) => selectOrthoLayer(e.target.value)}
                className="min-h-8 border border-line-strong bg-paper px-2 text-xs text-ink"
              >
                {orthoLayers.map((layer) => (
                  <option key={layer.id} value={layer.id}>
                    {layer.jobCode} · {layer.filename}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setOrthoVisible(!orthoVisible)}
              className={`inline-flex min-h-8 items-center gap-1 border px-2 text-xs ${
                orthoVisible ? "border-ink bg-ink text-paper" : "border-line-strong bg-paper text-ink"
              }`}
            >
              {orthoVisible ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
              <span>{orthoVisible ? "Visible" : "Hidden"}</span>
            </button>

            <button
              type="button"
              onClick={() => onFitOrtho?.(activeOrtho)}
              className="inline-flex min-h-8 items-center gap-1 border border-line-strong bg-paper px-2 text-xs text-ink"
            >
              <Crosshair className="size-3.5" aria-hidden />
              <span>Fit Ortho</span>
            </button>

            <button
              type="button"
              aria-pressed={defectPinMode}
              onClick={onToggleDefectPinMode}
              className={`inline-flex min-h-8 items-center gap-1 border px-2 text-xs ${
                defectPinMode
                  ? "border-oxblood bg-oxblood text-paper"
                  : "border-line-strong bg-paper text-ink"
              }`}
            >
              <MapPinPlus className="size-3.5" aria-hidden />
              <span>{defectPinMode ? "Tap ortho to pin defect" : "Pin Defect"}</span>
            </button>

            <label className="inline-flex min-h-8 items-center gap-1.5 border border-line-strong bg-paper px-2 text-[11px] text-sage">
              <span>Opacity</span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={orthoOpacity}
                onChange={(e) => setOrthoOpacity(Number(e.target.value))}
                aria-label="Orthomosaic opacity"
                className="w-16 accent-ink"
              />
              <span className="stat text-ink">{Math.round(orthoOpacity * 100)}%</span>
            </label>

            <button
              type="button"
              aria-label={`Remove orthomosaic ${activeOrtho.filename}`}
              onClick={() => removeOrthoLayer(activeOrtho.id)}
              className="inline-flex min-h-8 min-w-8 items-center justify-center border border-line-strong bg-paper text-sage hover:text-oxblood"
            >
              <Trash2 className="size-3.5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {orthoError && <p className="mt-2 text-xs text-oxblood">{orthoError}</p>}

      {activeOrtho && (
        <div className="mt-2 space-y-2 border-t border-line pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-sage">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="stat font-semibold text-ink">{activeOrtho.filename}</span>
              <span aria-hidden>·</span>
              <span className="stat">
                {activeOrtho.sourceWidth}×{activeOrtho.sourceHeight} px
              </span>
              <span aria-hidden>·</span>
              <span className="stat text-teal">{activeOrtho.gsdCmPerPx} cm/px GSD</span>
              <span aria-hidden>·</span>
              <span className="stat">{activeOrtho.crsLabel}</span>
            </div>
            <span className="stat text-[10px]">SHA-256 {activeOrtho.sha256.slice(0, 14)}...</span>
          </div>

          {activeOrtho.defects.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="eyebrow text-[10px] text-sage">Aerial defects ({activeOrtho.defects.length}):</span>
              {activeOrtho.defects.map((defect) => {
                const isSelected = defect.id === selectedDefectId;
                const isSevere = defect.severity === "severe";
                return (
                  <button
                    key={defect.id}
                    type="button"
                    onClick={() => onSelectDefect(defect)}
                    className={`inline-flex min-h-7 items-center gap-1 border px-2 text-[11px] ${
                      isSelected
                        ? "border-ink bg-ink text-paper"
                        : isSevere
                          ? "border-oxblood bg-paper text-oxblood"
                          : "border-line-strong bg-paper text-ink"
                    }`}
                  >
                    <span className="stat font-semibold">{defect.code}</span>
                    <span>{defect.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
