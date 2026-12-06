/** Start-up progress: components mark milestones as the first screen loads,
 * and the loading screen shows the share done before the welcome card appears.
 */

import { useSyncExternalStore } from "react";

export const BOOT_STEPS = [
  { key: "api", label: "Connecting to the SEF-Guard data service", weight: 15 },
  { key: "regional", label: "Loading FY2023 figures for 17 regions", weight: 15 },
  { key: "geo", label: "Placing 1,715 LGUs on the map", weight: 25 },
  { key: "map-style", label: "Building the 3D terrain", weight: 20 },
  { key: "map-tiles", label: "Drawing elevation and map tiles", weight: 25 },
] as const;
export type BootKey = (typeof BOOT_STEPS)[number]["key"];

let done = new Set<BootKey>();
const listeners = new Set<() => void>();

export function markBoot(key: BootKey) {
  if (done.has(key)) return;
  done = new Set(done).add(key);
  listeners.forEach((l) => l());
}

/** Marks every step done, e.g. after a timeout so a slow tile server never blocks the app. */
export function finishBoot() {
  done = new Set(BOOT_STEPS.map((s) => s.key));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useBootProgress() {
  const snapshot = useSyncExternalStore(subscribe, () => done, () => done);
  const pct = BOOT_STEPS.reduce((acc, s) => acc + (snapshot.has(s.key) ? s.weight : 0), 0);
  return { done: snapshot, pct, complete: pct >= 100 };
}
