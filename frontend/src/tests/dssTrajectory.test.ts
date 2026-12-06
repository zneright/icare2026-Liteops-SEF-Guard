import { describe, expect, it } from "vitest";
import { buildDssTrajectory } from "../lib/dssTrajectory";
import type { LGUHistoryPoint } from "../types/api";

function point(year: number, execution: number | null): LGUHistoryPoint {
  return {
    fiscal_year: year,
    is_preliminary: false,
    rpt_sef_php: null,
    total_sef_exp_php: null,
    net_unspent_proxy_php: null,
    cash_execution_ratio_pct: execution,
    gen_admin_share_pct: null,
  };
}

describe("buildDssTrajectory", () => {
  it("builds separate illustrative scenarios from the latest reported value and observed annual change", () => {
    const result = buildDssTrajectory(
      [point(2020, 40), point(2021, null), point(2024, 52)],
      4,
      3
    );

    expect(result.baselineYear).toBe(2024);
    expect(result.baselineExecutionPct).toBe(52);
    expect(result.observationsUsed).toBe(2);
    expect(result.observedAnnualChangePp).toBe(3);
    expect(result.scenarios[0].points.map((item) => item.executionPct)).toEqual([52, 52, 52, 52]);
    expect(result.scenarios[1].points.map((item) => item.executionPct)).toEqual([52, 55, 58, 61]);
    expect(result.scenarios[2].points.map((item) => item.executionPct)).toEqual([52, 56, 60, 64]);
  });

  it("keeps a flat illustrative baseline when there is too little valid history for a trend", () => {
    const result = buildDssTrajectory([point(2023, null), point(2024, 0)]);

    expect(result.observationsUsed).toBe(1);
    expect(result.observedAnnualChangePp).toBeNull();
    expect(result.scenarios[1].annualChangePp).toBeNull();
    expect(result.scenarios[1].points).toHaveLength(0);
    expect(result.scenarios[0].points.map((item) => item.executionPct)).toEqual([0, 0, 0, 0]);
    expect(result.scenarios[2].points[3].executionPct).toBe(15);
  });

  it("returns empty scenarios when no historical execution value is available", () => {
    const result = buildDssTrajectory([point(2023, null)]);

    expect(result.baselineYear).toBeNull();
    expect(result.observationsUsed).toBe(0);
    expect(result.scenarios.every((scenario) => scenario.points.length === 0)).toBe(true);
  });
});
