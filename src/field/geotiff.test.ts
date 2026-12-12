import test from "node:test";
import assert from "node:assert/strict";
import { JOBS } from "./model";
import {
  buildSampleGeoTiffBuffer,
  computeGsdCmPerPx,
  ingestGeoTiffBuffer,
  lonLatToPlatNorm,
  projectBoundingBoxToWgs84,
  utmToWgs84,
} from "./geotiff";

test("UTM Zone 14N inverse projection maps Euless TX coordinates accurately to WGS84", () => {
  // ~678320 E, 3634800 N in UTM Zone 14N corresponds to ~32.837 N, -97.094 W
  const { lat, lon } = utmToWgs84(678320, 3634800, 14, true);
  assert.ok(lat > 32.8 && lat < 32.9, `unexpected lat ${lat}`);
  assert.ok(lon > -97.2 && lon < -97.0, `unexpected lon ${lon}`);

  const projected = projectBoundingBoxToWgs84(
    [678300, 3634780, 678360, 3634830],
    { ProjectedCSTypeGeoKey: 32614 },
    { lat: 32.8371, lon: -97.0942 },
  );
  assert.equal(projected.crsLabel, "EPSG:32614 UTM 14N");
  assert.ok(projected.bounds.north > projected.bounds.south);
  assert.ok(projected.bounds.east > projected.bounds.west);
});

test("buildSampleGeoTiffBuffer encodes real GeoTIFF binary that ingests cleanly via geotiff decoder", async () => {
  const job = JOBS[0]!;
  const buffer = buildSampleGeoTiffBuffer(job);
  const layer = await ingestGeoTiffBuffer(buffer, "fw-1841-drone-ortho.tif", job);

  assert.equal(layer.sourceWidth, 256);
  assert.equal(layer.sourceHeight, 192);
  assert.equal(layer.samplesPerPixel, 3);
  assert.equal(layer.crsLabel, "EPSG:4326 WGS84");
  assert.equal(layer.sha256.length, 64);

  const midLat = (layer.bounds.north + layer.bounds.south) / 2;
  const midLon = (layer.bounds.east + layer.bounds.west) / 2;
  assert.ok(Math.abs(midLat - job.lat) < 0.0002);
  assert.ok(Math.abs(midLon - job.lon) < 0.0002);

  const gsd = computeGsdCmPerPx(layer.bounds, layer.sourceWidth);
  assert.ok(gsd > 10 && gsd < 40, `expected realistic drone GSD, got ${gsd}`);
  assert.ok(layer.defects.length >= 1, "expected scanned aerial defects");

  const norm = lonLatToPlatNorm(job.lat, job.lon);
  assert.ok(norm.nx > 0 && norm.nx < 1 && norm.ny > 0 && norm.ny < 1);
});
