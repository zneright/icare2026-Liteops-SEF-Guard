import { describe, expect, it } from "vitest";
import { buildDssDecision } from "../lib/dssDecision";
import type { RegionalItem } from "../types/api";

function regionalItem(
  region: string,
  execution: number | null,
  unspent: number
): RegionalItem {
  return {
    region,
    geographic_grain: "Administrative Region",
    sef_fy2023: {
      fiscal_year: 2023,
      reporting_lgus: 1,
      reported_sef_collections_php: 100_000_000,
      reported_sef_expenditures_php: 80_000_000,
      net_unspent_sef_proxy_php: unspent,
      aggregate_cash_execution_ratio_pct: execution,
      median_lgu_cash_execution_ratio_pct: execution,
      lgus_below_50pct: 0,
    },
    basic_education: {
      enrolment_reference_period: "",
      schools_reference_period: "",
      ner_elem_total_pct: null,
      ner_jhs_total_pct: null,
      ner_shs_total_pct: null,
      csr_elem_total_pct: null,
      csr_jhs_total_pct: null,
      schools_elem_public_sy2023_24: null,
      teachers_public_elem_sy2022_23: null,
    },
    learning_and_literacy: {
      nat_g6_reference_period: "",
      nat_g10_g12_reference_period: "",
      flemms_reference_period: "",
      nat_g6_overall_mps: null,
      nat_g6_math_mps: null,
      nat_g6_english_mps: null,
      nat_g10_overall_mps: null,
      nat_g12_overall_mps: null,
      basic_lit_2024_pct: null,
      func_lit_2024_pct: null,
      func_lit_2024_male_pct: null,
      func_lit_2024_female_pct: null,
    },
  };
}

function lgu(overrides: Partial<Parameters<typeof buildDssDecision>[0]> = {}) {
  return {
    lgu_id: "sample::lgu::municipality",
    region: "Region I",
    current_year_cash_execution_ratio_pct: 40,
    net_unspent_sef_proxy_php: 70_000_000,
    zero_execution_flag: false,
    insufficient_data_flag: false,
    general_administration_share_pct: 20,
    reported_sef_collections_php: 100_000_000,
    reported_sef_expenditures_php: 40_000_000,
    exceeds_100pct_carryover_note: false,
    poverty_peer_context: {
      peer_median_execution_pct: 60,
      peer_group_id: "CLUSTER_4",
      cv_2023_reliability_bracket: "<= 20%",
    },
    ...overrides,
  };
}

describe("buildDssDecision", () => {
  it("explains a P1 rule and calculates peer gaps, illustrative peso gap, and regional rank", () => {
    const regionI = regionalItem("Region I", 70, 40_000_000);
    const regions = [regionI, regionalItem("Region II", 80, 90_000_000)];
    const result = buildDssDecision(lgu(), regionI, regions, 50, 95);

    expect(result.tier).toBe("P1");
    expect(result.rule).toContain("P1 because execution 40.00% < 50% AND net unspent ₱70.00M ≥ ₱50M.");
    expect(result.peerGapPp).toBe(20);
    expect(result.pesoGapPhp).toBe(20_000_000);
    expect(result.regionalRank).toBe(2);
    expect(result.regionalCount).toBe(2);
    expect(result.regionalUnspentPhp).toBe(40_000_000);
    expect(result.actions.length).toBeGreaterThanOrEqual(3);
    expect(result.actions.every((action) => action.url.startsWith("https://"))).toBe(true);
  });

  it("assigns P2 to non-P1 fiscal flags and does not invent a peso gap without peer data", () => {
    const result = buildDssDecision(
      lgu({
        current_year_cash_execution_ratio_pct: null,
        net_unspent_sef_proxy_php: null,
        zero_execution_flag: false,
        insufficient_data_flag: true,
        general_administration_share_pct: 98,
        poverty_peer_context: {
          peer_median_execution_pct: null,
          peer_group_id: "CLUSTER_4",
          cv_2023_reliability_bracket: null,
        },
      }),
      null,
      [],
      50,
      95
    );

    expect(result.tier).toBe("P2");
    expect(result.rule).toContain("P2 because");
    expect(result.pesoGapPhp).toBeNull();
    expect(result.regionalRank).toBeNull();
    expect(result.actions).toHaveLength(3);
  });

  it("uses zero execution as the P1 escalation trigger when the unspent proxy is below the cutoff", () => {
    const result = buildDssDecision(
      lgu({
        current_year_cash_execution_ratio_pct: 0,
        net_unspent_sef_proxy_php: 1_000_000,
        zero_execution_flag: false,
      }),
      null,
      [],
      50,
      95
    );

    expect(result.tier).toBe("P1");
    expect(result.rule).toContain("zero execution detected");
  });

  it("uses P3 when no fiscal flags fire and provides a monitoring plan", () => {
    const result = buildDssDecision(
      lgu({
        current_year_cash_execution_ratio_pct: 75,
        net_unspent_sef_proxy_php: 10_000_000,
        general_administration_share_pct: 50,
        poverty_peer_context: {
          peer_median_execution_pct: 60,
          peer_group_id: "CLUSTER_4",
          cv_2023_reliability_bracket: "<= 20%",
        },
      }),
      null,
      [],
      50,
      95
    );

    expect(result.tier).toBe("P3");
    expect(result.rule).toMatch(/no Low Execution, GA threshold, or Zero\/Missing fiscal flag fired/);
    expect(result.actions).toHaveLength(3);
    expect(result.pesoGapPhp).toBeNull();
  });
});
