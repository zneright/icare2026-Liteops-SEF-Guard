/** Verified 1-to-1 PSGC mapping & pinned provenance for the bundled 17-region Philippine GeoJSON.
 * Source: faeldon/philippines-json-maps — pinned tag 2023-4q (pre-NIR 17-region vintage).
 * License: MIT License (repository) | Underlying boundaries: NAMRIA / PSA / UN OCHA PSGC.
 */

export const GEOJSON_PROVENANCE = {
  repository: "faeldon/philippines-json-maps",
  pinnedTag: "2023-4q",
  pinnedCommit: "209763ab80e8a3def8446fad878a726749128942",
  sourceUrl:
    "https://raw.githubusercontent.com/faeldon/philippines-json-maps/209763ab80e8a3def8446fad878a726749128942/2023/geojson/country/lowres/country.0.001.json",
  sha256: "D1B79CEDE08318211981DF24B679A3B4547E8E4F6DBE9B8A96EE3617810B980F",
  repoLicense: "MIT License",
  boundaryAttribution: "NAMRIA / PSA / UN OCHA (PSGC 2023-Q4)",
} as const;

export const PSGC_TO_SEF_REGION: Record<number, string> = {
  100000000: "Region I",
  200000000: "Region II",
  300000000: "Region III",
  400000000: "Region IV-A",
  500000000: "Region V",
  600000000: "Region VI",
  700000000: "Region VII",
  800000000: "Region VIII",
  900000000: "Region IX",
  1000000000: "Region X",
  1100000000: "Region XI",
  1200000000: "Region XII",
  1300000000: "NCR",
  1400000000: "CAR",
  1600000000: "Region XIII",
  1700000000: "Region IV-B",
  1900000000: "BARMM",
};
