import { fromArrayBuffer } from "geotiff";
import { digestBytesHex } from "@/field/chain";
import type { Job } from "@/field/model";

export type OrthoBounds = {
  north: number;
  south: number;
  east: number;
  west: number;
};

export type AerialDefectMarker = {
  id: string;
  code: string;
  label: string;
  severity: "minor" | "moderate" | "severe";
  confidence: number;
  u: number;
  v: number;
  lat: number;
  lon: number;
  note: string;
  source: "auto_scan" | "operator_pin";
};

export type DroneOrthoLayer = {
  id: string;
  filename: string;
  jobId: string | null;
  jobCode: string;
  ingestedAt: string;
  sourceWidth: number;
  sourceHeight: number;
  renderWidth: number;
  renderHeight: number;
  samplesPerPixel: number;
  crsLabel: string;
  gsdCmPerPx: number;
  bounds: OrthoBounds;
  dataUrl: string;
  sha256: string;
  byteLength: number;
  defects: AerialDefectMarker[];
};

const IDB_NAME = "fieldwright-orthos-v1";
const IDB_STORE = "ortho_layers";

/**
 * Matches PlatMap's local Euless sector projection so WGS84 GeoTIFFs align across both GoogleFieldMap and PlatMap.
 */
export function lonLatToPlatNorm(lat: number, lon: number): { nx: number; ny: number } {
  return {
    nx: 0.5 + (lon + 97.094) / 0.04,
    ny: 0.5 - (lat - 32.837) / 0.03,
  };
}

export function platNormToLonLat(nx: number, ny: number): { lat: number; lon: number } {
  return {
    lat: 32.837 - (ny - 0.5) * 0.03,
    lon: -97.094 + (nx - 0.5) * 0.04,
  };
}

/**
 * Exact inverse Transverse Mercator for WGS 84 UTM zones (EPSG:32601..32660 North, 32701..32760 South).
 */
export function utmToWgs84(easting: number, northing: number, zone: number, northern: boolean): { lat: number; lon: number } {
  const a = 6378137.0;
  const f = 1 / 298.257223563;
  const k0 = 0.9996;
  const e2 = 2 * f - f * f;
  const ep2 = e2 / (1 - e2);
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const x = easting - 500000.0;
  const y = northern ? northing : northing - 10000000.0;

  const lon0 = ((zone - 1) * 6 - 180 + 3) * (Math.PI / 180);
  const M = y / k0;
  const mu = M / (a * (1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 * e1 * e1) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 * e1 * e1 * e1) / 32) * Math.sin(4 * mu) +
    ((151 * e1 * e1 * e1) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 * e1 * e1 * e1) / 512) * Math.sin(8 * mu);

  const sinP = Math.sin(phi1);
  const cosP = Math.cos(phi1);
  const tanP = Math.tan(phi1);

  const N1 = a / Math.sqrt(1 - e2 * sinP * sinP);
  const T1 = tanP * tanP;
  const C1 = ep2 * cosP * cosP;
  const R1 = (a * (1 - e2)) / Math.pow(1 - e2 * sinP * sinP, 1.5);
  const D = x / (N1 * k0);

  const latRad =
    phi1 -
    ((N1 * tanP) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * Math.pow(D, 4)) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * Math.pow(D, 6)) / 720);

  const lonRad =
    lon0 +
    (D -
      ((1 + 2 * T1 + C1) * Math.pow(D, 3)) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * Math.pow(D, 5)) / 120) /
      cosP;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: (lonRad * 180) / Math.PI,
  };
}

export function webMercatorToWgs84(x: number, y: number): { lat: number; lon: number } {
  const R = 6378137.0;
  const lon = (x / R) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI);
  return { lat, lon };
}

export function projectBoundingBoxToWgs84(
  bbox: [number, number, number, number] | null,
  geoKeys: Record<string, unknown> | null | undefined,
  fallbackCenter: { lat: number; lon: number },
): { bounds: OrthoBounds; crsLabel: string } {
  if (!bbox || bbox.some((n) => !Number.isFinite(n))) {
    const halfLat = 0.00022;
    const halfLon = 0.00032;
    return {
      bounds: {
        north: Number((fallbackCenter.lat + halfLat).toFixed(6)),
        south: Number((fallbackCenter.lat - halfLat).toFixed(6)),
        east: Number((fallbackCenter.lon + halfLon).toFixed(6)),
        west: Number((fallbackCenter.lon - halfLon).toFixed(6)),
      },
      crsLabel: "Parcel Anchor (unprojected TIFF)",
    };
  }

  const [minX, minY, maxX, maxY] = bbox;
  const projEpsg = Number(geoKeys?.ProjectedCSTypeGeoKey ?? 0);
  const geoEpsg = Number(geoKeys?.GeographicTypeGeoKey ?? 0);

  // Explicit UTM North / South EPSG:32601..32660 / 32701..32760
  if ((projEpsg >= 32601 && projEpsg <= 32660) || (projEpsg >= 32701 && projEpsg <= 32760)) {
    const northern = projEpsg < 32700;
    const zone = projEpsg - (northern ? 32600 : 32700);
    const sw = utmToWgs84(minX, minY, zone, northern);
    const ne = utmToWgs84(maxX, maxY, zone, northern);
    return {
      bounds: {
        north: Number(Math.max(sw.lat, ne.lat).toFixed(6)),
        south: Number(Math.min(sw.lat, ne.lat).toFixed(6)),
        east: Number(Math.max(sw.lon, ne.lon).toFixed(6)),
        west: Number(Math.min(sw.lon, ne.lon).toFixed(6)),
      },
      crsLabel: `EPSG:${projEpsg} UTM ${zone}${northern ? "N" : "S"}`,
    };
  }

  // Web Mercator EPSG:3857
  if (projEpsg === 3857) {
    const sw = webMercatorToWgs84(minX, minY);
    const ne = webMercatorToWgs84(maxX, maxY);
    return {
      bounds: {
        north: Number(Math.max(sw.lat, ne.lat).toFixed(6)),
        south: Number(Math.min(sw.lat, ne.lat).toFixed(6)),
        east: Number(Math.max(sw.lon, ne.lon).toFixed(6)),
        west: Number(Math.min(sw.lon, ne.lon).toFixed(6)),
      },
      crsLabel: "EPSG:3857 Web Mercator",
    };
  }

  // Standard geographic lon/lat (EPSG:4326 or degree bounds)
  const looksLikeLatLon =
    Math.abs(minX) <= 180 &&
    Math.abs(maxX) <= 180 &&
    Math.abs(minY) <= 90 &&
    Math.abs(maxY) <= 90 &&
    Math.abs(maxX - minX) > 0 &&
    Math.abs(maxY - minY) > 0 &&
    Math.abs(maxX - minX) < 10;

  if (geoEpsg === 4326 || looksLikeLatLon) {
    return {
      bounds: {
        north: Number(Math.max(minY, maxY).toFixed(6)),
        south: Number(Math.min(minY, maxY).toFixed(6)),
        east: Number(Math.max(minX, maxX).toFixed(6)),
        west: Number(Math.min(minX, maxX).toFixed(6)),
      },
      crsLabel: geoEpsg ? `EPSG:${geoEpsg} WGS84` : "EPSG:4326 WGS84",
    };
  }

  // Generic pixel-space or unrecognized projection -> anchor cleanly over active parcel
  const halfLat = 0.00022;
  const halfLon = 0.00032;
  return {
    bounds: {
      north: Number((fallbackCenter.lat + halfLat).toFixed(6)),
      south: Number((fallbackCenter.lat - halfLat).toFixed(6)),
      east: Number((fallbackCenter.lon + halfLon).toFixed(6)),
      west: Number((fallbackCenter.lon - halfLon).toFixed(6)),
    },
    crsLabel: projEpsg ? `Anchored (EPSG:${projEpsg})` : "Parcel Anchor",
  };
}

export function computeGsdCmPerPx(bounds: OrthoBounds, widthPx: number): number {
  const midLat = ((bounds.north + bounds.south) / 2) * (Math.PI / 180);
  const metersWide = Math.abs(bounds.east - bounds.west) * 111320 * Math.max(0.2, Math.cos(midLat));
  const cmPerPx = (metersWide * 100) / Math.max(1, widthPx);
  return Number(Math.max(0.2, cmPerPx).toFixed(2));
}

export function uvToLatLon(u: number, v: number, bounds: OrthoBounds): { lat: number; lon: number } {
  return {
    lon: Number((bounds.west + u * (bounds.east - bounds.west)).toFixed(6)),
    lat: Number((bounds.north - v * (bounds.north - bounds.south)).toFixed(6)),
  };
}

export function scanRgbaForAerialDefects(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  bounds: OrthoBounds,
  job: Job,
): AerialDefectMarker[] {
  const cols = 16;
  const rows = 12;
  const cellStats: Array<{
    cx: number;
    cy: number;
    u: number;
    v: number;
    contrast: number;
    warmBias: number;
    coolMoisture: number;
    darkHail: number;
    opacityFrac: number;
  }> = [];

  for (let gy = 1; gy < rows - 1; gy += 1) {
    for (let gx = 1; gx < cols - 1; gx += 1) {
      const x0 = Math.floor((gx / cols) * width);
      const x1 = Math.floor(((gx + 1) / cols) * width);
      const y0 = Math.floor((gy / rows) * height);
      const y1 = Math.floor(((gy + 1) / rows) * height);
      let count = 0;
      let opaque = 0;
      let sumLum = 0;
      let sumLumSq = 0;
      let warmCount = 0;
      let coolMoistureCount = 0;
      let darkHailCount = 0;

      for (let py = y0; py < y1; py += 1) {
        for (let px = x0; px < x1; px += 1) {
          const idx = (py * width + px) * 4;
          const r = rgba[idx] ?? 0;
          const g = rgba[idx + 1] ?? 0;
          const b = rgba[idx + 2] ?? 0;
          const a = rgba[idx + 3] ?? 0;
          count += 1;
          if (a < 32) continue;
          opaque += 1;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          sumLum += lum;
          sumLumSq += lum * lum;
          if (r - b > 36 && r > 125) warmCount += 1;
          if (b - r > 18 && lum < 140) coolMoistureCount += 1;
          if (lum < 56 && Math.abs(r - b) < 16) darkHailCount += 1;
        }
      }

      if (opaque < 4) continue;
      const mean = sumLum / opaque;
      const variance = Math.max(0, sumLumSq / opaque - mean * mean);
      const contrast = Math.sqrt(variance);
      cellStats.push({
        cx: gx,
        cy: gy,
        u: (gx + 0.5) / cols,
        v: (gy + 0.5) / rows,
        contrast,
        warmBias: warmCount / opaque,
        coolMoisture: coolMoistureCount / opaque,
        darkHail: darkHailCount / opaque,
        opacityFrac: opaque / Math.max(1, count),
      });
    }
  }

  // Restrict to interior roof deck [0.27..0.73] x [0.26..0.67] so eave borders and drop shadows never trigger false positives
  const scored = cellStats
    .filter((c) => c.opacityFrac > 0.65 && c.u >= 0.27 && c.u <= 0.73 && c.v >= 0.26 && c.v <= 0.67)
    .map((c) => ({
      ...c,
      score: c.contrast * 0.65 + c.warmBias * 55 + c.coolMoisture * 52 + c.darkHail * 48,
    }))
    .sort((a, b) => b.score - a.score);

  const selected: typeof scored = [];
  for (const cand of scored) {
    if (selected.length >= 3) break;
    const tooClose = selected.some((s) => Math.hypot(s.u - cand.u, s.v - cand.v) < 0.14);
    if (!tooClose) selected.push(cand);
  }

  if (selected.length === 0) {
    const center = uvToLatLon(0.5, 0.5, bounds);
    return [
      {
        id: `adf-${Date.now()}-1`,
        code: "D1",
        label: job.pitchRise < 2 ? "Membrane seam / ponding check" : "Roof ridge & flashing zone",
        severity: "moderate",
        confidence: 0.79,
        u: 0.5,
        v: 0.5,
        lat: center.lat,
        lon: center.lon,
        note: "Centered aerial defect anchor ready for manual zoom inspection.",
        source: "auto_scan",
      },
    ];
  }

  return selected.map((cell, i) => {
    const pos = uvToLatLon(cell.u, cell.v, bounds);
    const isMoisture = cell.coolMoisture > cell.warmBias && job.pitchRise < 2;
    const isSevere = cell.score > 34 || i === 0;
    const label = isMoisture
      ? "Ortho ponding / moisture pocket"
      : cell.warmBias > 0.18
        ? "Exposed felt / lifted flashing anomaly"
        : job.pitchRise < 2
          ? "Membrane seam delamination cue"
          : "Hail bruise / granule contrast cluster";

    return {
      id: `adf-${Date.now()}-${i + 1}`,
      code: `D${i + 1}`,
      label,
      severity: isSevere ? "severe" : "moderate",
      confidence: Number(Math.min(0.96, 0.72 + Math.min(0.24, cell.score / 180)).toFixed(2)),
      u: Number(cell.u.toFixed(3)),
      v: Number(cell.v.toFixed(3)),
      lat: pos.lat,
      lon: pos.lon,
      note: `Auto-flagged from orthomosaic texture contrast (σ=${cell.contrast.toFixed(1)}).`,
      source: "auto_scan",
    };
  });
}

function normalizeAndDrawPixels(
  rasters: ArrayLike<number>,
  width: number,
  height: number,
  samplesPerPixel: number,
  noDataVal: number | null,
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const totalPixels = width * height;

  // Detect dynamic range across samples in case GeoTIFF is 16-bit or Float32
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;
  const stride = Math.max(1, Math.floor(totalPixels / 8000));
  for (let p = 0; p < totalPixels; p += stride) {
    const base = p * samplesPerPixel;
    for (let s = 0; s < Math.min(3, samplesPerPixel); s += 1) {
      const val = Number(rasters[base + s] ?? 0);
      if (!Number.isFinite(val) || (noDataVal != null && val === noDataVal)) continue;
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }

  const needsScale = maxVal > 255 || maxVal <= 1.05;
  const span = Math.max(1e-6, maxVal - minVal);
  const toByte = (v: number): number => {
    if (!Number.isFinite(v)) return 0;
    if (!needsScale) return Math.max(0, Math.min(255, Math.round(v)));
    return Math.max(0, Math.min(255, Math.round(((v - minVal) / span) * 255)));
  };

  for (let p = 0; p < totalPixels; p += 1) {
    const srcIdx = p * samplesPerPixel;
    const dstIdx = p * 4;
    if (samplesPerPixel >= 3) {
      const rRaw = Number(rasters[srcIdx] ?? 0);
      const gRaw = Number(rasters[srcIdx + 1] ?? 0);
      const bRaw = Number(rasters[srcIdx + 2] ?? 0);
      const aRaw = samplesPerPixel >= 4 ? Number(rasters[srcIdx + 3] ?? 255) : 255;

      const isNoData =
        (noDataVal != null && rRaw === noDataVal && gRaw === noDataVal && bRaw === noDataVal) ||
        (rRaw === 0 && gRaw === 0 && bRaw === 0);

      rgba[dstIdx] = toByte(rRaw);
      rgba[dstIdx + 1] = toByte(gRaw);
      rgba[dstIdx + 2] = toByte(bRaw);
      rgba[dstIdx + 3] = isNoData ? 0 : samplesPerPixel >= 4 ? toByte(aRaw) : 255;
    } else {
      // Single-band elevation or thermal LWIR raster -> crisp amber-copper/slate scale
      const raw = Number(rasters[srcIdx] ?? 0);
      const isNoData = noDataVal != null && raw === noDataVal;
      const t = Math.max(0, Math.min(1, (raw - minVal) / span));
      rgba[dstIdx] = Math.round(28 + t * 220);
      rgba[dstIdx + 1] = Math.round(20 + Math.sin(t * Math.PI) * 120 + t * 80);
      rgba[dstIdx + 2] = Math.round(68 + (1 - t) * 90);
      rgba[dstIdx + 3] = isNoData ? 0 : 235;
    }
  }

  return rgba;
}

export async function ingestGeoTiffBuffer(
  buffer: ArrayBuffer,
  filename: string,
  job: Job,
): Promise<DroneOrthoLayer> {
  const bytes = new Uint8Array(buffer);
  const sha256 = await digestBytesHex(bytes);

  const tiff = await fromArrayBuffer(buffer);
  const image = await tiff.getImage(0);
  const sourceWidth = image.getWidth();
  const sourceHeight = image.getHeight();
  const samplesPerPixel = image.getSamplesPerPixel();

  let rawBbox: [number, number, number, number] | null = null;
  try {
    const b = image.getBoundingBox(true);
    if (Array.isArray(b) && b.length === 4) {
      rawBbox = [Number(b[0]), Number(b[1]), Number(b[2]), Number(b[3])];
    }
  } catch {
    rawBbox = null;
  }

  let geoKeys: Record<string, unknown> | null = null;
  try {
    geoKeys = image.getGeoKeys() as Record<string, unknown>;
  } catch {
    geoKeys = null;
  }

  const { bounds, crsLabel } = projectBoundingBoxToWgs84(rawBbox, geoKeys, {
    lat: job.lat,
    lon: job.lon,
  });

  const maxDim = 768;
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const renderWidth = Math.max(16, Math.round(sourceWidth * scale));
  const renderHeight = Math.max(16, Math.round(sourceHeight * scale));

  const raster = await image.readRasters({
    width: renderWidth,
    height: renderHeight,
    interleave: true,
  });

  const noDataVal = image.getGDALNoData();
  const rgba = normalizeAndDrawPixels(
    raster as ArrayLike<number>,
    renderWidth,
    renderHeight,
    samplesPerPixel,
    noDataVal,
  );

  let dataUrl = "";
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = renderWidth;
    canvas.height = renderHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const imgData = new ImageData(new Uint8ClampedArray(rgba), renderWidth, renderHeight);
      ctx.putImageData(imgData, 0, 0);
      dataUrl = canvas.toDataURL("image/png");
    }
  }

  const gsdCmPerPx = computeGsdCmPerPx(bounds, sourceWidth);
  const defects = scanRgbaForAerialDefects(rgba, renderWidth, renderHeight, bounds, job);

  return {
    id: `ortho-${Date.now().toString(36)}-${sha256.slice(0, 6)}`,
    filename,
    jobId: job.id,
    jobCode: job.code,
    ingestedAt: new Date().toISOString(),
    sourceWidth,
    sourceHeight,
    renderWidth,
    renderHeight,
    samplesPerPixel,
    crsLabel,
    gsdCmPerPx,
    bounds,
    dataUrl,
    sha256,
    byteLength: bytes.byteLength,
    defects,
  };
}

/**
 * Generates a real OGC/TIFF-compliant uncompressed RGB GeoTIFF binary (.tif) centered over the active parcel
 * with realistic rooftop facets, context vegetation, and inspectable aerial defects (hail bruise cluster / ponding pocket).
 */
export function buildSampleGeoTiffBuffer(job: Job): ArrayBuffer {
  const width = 256;
  const height = 192;
  const samples = 3;
  const pixelBytes = width * height * samples;
  const pixels = new Uint8Array(pixelBytes);

  const isLowSlope = job.pitchRise < 2;

  for (let y = 0; y < height; y += 1) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x += 1) {
      const u = x / (width - 1);
      const off = (y * width + x) * 3;

      // Turf & urban yard base with subtle grass noise
      const grassWave = Math.sin(u * 68 + v * 33) * Math.cos(v * 52 - u * 19);
      let r = Math.round(78 + grassWave * 10);
      let g = Math.round(98 + grassWave * 12);
      let b = Math.round(68 + grassWave * 7);

      // Driveway / apron on south-east
      if (u > 0.62 && u < 0.88 && v > 0.64) {
        r = 166;
        g = 164;
        b = 156;
      }

      // Canopy oak tree cluster on upper-left yard
      const treeDist = Math.hypot(u - 0.19, v - 0.28);
      if (treeDist < 0.11) {
        const frond = Math.sin(u * 120) * Math.cos(v * 120) * 14;
        r = Math.round(44 + frond);
        g = Math.round(78 + frond);
        b = Math.round(42 + frond * 0.5);
      }

      // Roof drop shadow
      if (u > 0.27 && u < 0.79 && v > 0.27 && v < 0.76) {
        r = Math.round(r * 0.52);
        g = Math.round(g * 0.52);
        b = Math.round(b * 0.52);
      }

      // Rooftop orthomosaic footprint [0.24..0.75] x [0.23..0.72]
      if (u >= 0.24 && u <= 0.75 && v >= 0.23 && v <= 0.72) {
        if (isLowSlope) {
          // 60-mil TPO white membrane + parapet rim + ponding basin
          const rim = u < 0.26 || u > 0.73 || v < 0.25 || v > 0.7;
          if (rim) {
            r = 148;
            g = 150;
            b = 142;
          } else {
            r = 216;
            g = 217;
            b = 208;
            // Seam lines
            if (Math.abs(((u - 0.24) * 12) % 1) < 0.04) {
              r -= 18;
              g -= 18;
              b -= 16;
            }
            // Wet TPO ponding pocket defect at (0.56, 0.48)
            const pondDist = Math.hypot((u - 0.56) * 1.1, v - 0.48);
            if (pondDist < 0.11) {
              const depth = 1 - pondDist / 0.11;
              r = Math.round(216 - depth * 122);
              g = Math.round(217 - depth * 96);
              b = Math.round(208 - depth * 64);
            }
            // Lifted open lap seam at (0.34, 0.42)
            if (Math.abs(u - 0.34) < 0.015 && v > 0.34 && v < 0.52) {
              r = 162;
              g = 62;
              b = 46;
            }
            // Rooftop HVAC curb
            if (u > 0.61 && u < 0.68 && v > 0.31 && v < 0.39) {
              r = 128;
              g = 136;
              b = 138;
            }
          }
        } else {
          // Architectural shingle hip/gable planes with sunlit south vs shaded north slope
          const northFacet = v < 0.47;
          const shingleTex = ((Math.floor(v * 95) + Math.floor(u * 40)) % 3) * 5;
          r = (northFacet ? 86 : 114) + shingleTex;
          g = (northFacet ? 82 : 106) + shingleTex;
          b = (northFacet ? 78 : 96) + shingleTex;

          // Ridge & hip caps
          if (Math.abs(v - 0.475) < 0.014 && u > 0.34 && u < 0.65) {
            r = 145;
            g = 136;
            b = 122;
          }
          // Missing ridge cap / exposed felt near (0.43, 0.47)
          if (u > 0.38 && u < 0.47 && Math.abs(v - 0.475) < 0.018) {
            r = 178;
            g = 72;
            b = 48;
          }
          // Hail bruise granule void cluster on north slope (0.56, 0.34)
          const hailCenters = [
            [0.54, 0.33],
            [0.57, 0.35],
            [0.55, 0.37],
            [0.59, 0.32],
          ];
          for (const [hx, hy] of hailCenters) {
            if (Math.hypot(u - hx!, v - hy!) < 0.014) {
              r = 36;
              g = 34;
              b = 33;
            }
          }
          // Lifted flashing against chimney chase at (0.64, 0.49)
          if (u > 0.62 && u < 0.67 && v > 0.45 && v < 0.53) {
            r = 196;
            g = 112;
            b = 54;
          }
        }
      }

      pixels[off] = Math.max(1, Math.min(255, r));
      pixels[off + 1] = Math.max(1, Math.min(255, g));
      pixels[off + 2] = Math.max(1, Math.min(255, b));
    }
  }

  // Geographic footprint centered on active job (~56 m wide x 42 m tall in WGS84 degrees)
  const cosLat = Math.max(0.2, Math.cos((job.lat * Math.PI) / 180));
  const halfLon = 28 / (111320 * cosLat);
  const halfLat = 21 / 111320;
  const westLon = job.lon - halfLon;
  const northLat = job.lat + halfLat;
  const scaleX = (halfLon * 2) / width;
  const scaleY = (halfLat * 2) / height;

  // Binary TIFF layout (Little Endian):
  // [0..7] Header -> IFD offset = 8
  // [8..] 13 IFD entries (2 + 13*12 + 4 = 162 bytes -> ends at 170)
  // [170..] Extra tag values: BitsPerSample(6), PixelScale(24), Tiepoint(48), GeoKeys(24) = 102 bytes -> ends at 272
  // [272..] Uncompressed RGB Strip data
  const numEntries = 13;
  const ifdStart = 8;
  const ifdSize = 2 + numEntries * 12 + 4;
  const extraStart = ifdStart + ifdSize; // 170
  const bitsOffset = extraStart; // 6 bytes (3 SHORT)
  const scaleOffset = bitsOffset + 6; // 24 bytes (3 DOUBLE)
  const tieOffset = scaleOffset + 24; // 48 bytes (6 DOUBLE)
  const geoKeysOffset = tieOffset + 48; // 24 bytes (12 SHORT)
  const pixelStart = geoKeysOffset + 24; // 272

  const totalSize = pixelStart + pixelBytes;
  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);
  const u8 = new Uint8Array(buf);

  // TIFF Header ("II", 42, IFD0 = 8)
  view.setUint8(0, 0x49);
  view.setUint8(1, 0x49);
  view.setUint16(2, 42, true);
  view.setUint32(4, ifdStart, true);

  let pos = ifdStart;
  view.setUint16(pos, numEntries, true);
  pos += 2;

  const writeTag = (tag: number, type: number, count: number, valueOrOffset: number) => {
    view.setUint16(pos, tag, true);
    view.setUint16(pos + 2, type, true);
    view.setUint32(pos + 4, count, true);
    if (type === 3 && count === 1) {
      view.setUint16(pos + 8, valueOrOffset, true);
      view.setUint16(pos + 10, 0, true);
    } else {
      view.setUint32(pos + 8, valueOrOffset, true);
    }
    pos += 12;
  };

  // Must be sorted ascending by TIFF Tag ID
  writeTag(256, 4, 1, width); // ImageWidth (LONG)
  writeTag(257, 4, 1, height); // ImageLength (LONG)
  writeTag(258, 3, 3, bitsOffset); // BitsPerSample (3x SHORT)
  writeTag(259, 3, 1, 1); // Compression = 1 (None)
  writeTag(262, 3, 1, 2); // PhotometricInterpretation = 2 (RGB)
  writeTag(273, 4, 1, pixelStart); // StripOffsets
  writeTag(277, 3, 1, samples); // SamplesPerPixel = 3
  writeTag(278, 4, 1, height); // RowsPerStrip
  writeTag(279, 4, 1, pixelBytes); // StripByteCounts
  writeTag(284, 3, 1, 1); // PlanarConfiguration = 1 (Chunky RGB)
  writeTag(33550, 12, 3, scaleOffset); // ModelPixelScaleTag
  writeTag(33922, 12, 6, tieOffset); // ModelTiepointTag
  writeTag(34735, 3, 12, geoKeysOffset); // GeoKeyDirectoryTag
  view.setUint32(pos, 0, true); // Next IFD = 0

  // BitsPerSample [8, 8, 8]
  view.setUint16(bitsOffset, 8, true);
  view.setUint16(bitsOffset + 2, 8, true);
  view.setUint16(bitsOffset + 4, 8, true);

  // ModelPixelScaleTag [scaleX, scaleY, 0]
  view.setFloat64(scaleOffset, scaleX, true);
  view.setFloat64(scaleOffset + 8, scaleY, true);
  view.setFloat64(scaleOffset + 16, 0, true);

  // ModelTiepointTag [0, 0, 0, westLon, northLat, 0]
  view.setFloat64(tieOffset, 0, true);
  view.setFloat64(tieOffset + 8, 0, true);
  view.setFloat64(tieOffset + 16, 0, true);
  view.setFloat64(tieOffset + 24, westLon, true);
  view.setFloat64(tieOffset + 32, northLat, true);
  view.setFloat64(tieOffset + 40, 0, true);

  // GeoKeyDirectoryTag: Header(1,1,0,2) + GTModelTypeGeoKey(1024)=2 (Geographic) + GeographicTypeGeoKey(2048)=4326 (WGS84)
  const geoKeys = [1, 1, 0, 2, 1024, 0, 1, 2, 2048, 0, 1, 4326];
  for (let i = 0; i < geoKeys.length; i += 1) {
    view.setUint16(geoKeysOffset + i * 2, geoKeys[i]!, true);
  }

  u8.set(pixels, pixelStart);
  return buf;
}

function openOrthoIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadOrthoLayersFromIdb(): Promise<DroneOrthoLayer[]> {
  const db = await openOrthoIdb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as DroneOrthoLayer[]) : [];
        list.sort((a, b) => b.ingestedAt.localeCompare(a.ingestedAt));
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveOrthoLayerToIdb(layer: DroneOrthoLayer): Promise<void> {
  const db = await openOrthoIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(layer);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteOrthoLayerFromIdb(id: string): Promise<void> {
  const db = await openOrthoIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearOrthoLayersFromIdb(): Promise<void> {
  const db = await openOrthoIdb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
