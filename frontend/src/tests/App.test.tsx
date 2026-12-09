/** Vitest + React Testing Library suite for the five-step SEF-Guard workspace.
 * Uses isolated mock fixtures; never touches backend artifacts.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { api, ApiError } from "../lib/api";
import { getExecutionSeverity, getSeverity5Step, SEVERITY_5STEP_HEX } from "../lib/severityScale";
import type { GeoLgusResponse, GeoProvincesResponse, RegionPlanResponse, DecisionFlow, LguTriageResponse, PovertyPeersResponse, SavedDecision, TriageItem, TriageListResponse } from "../types/api";

const { mockMapRemove, mockFlyTo, mockEaseTo } = vi.hoisted(() => ({
  mockMapRemove: vi.fn(),
  mockFlyTo: vi.fn(),
  mockEaseTo: vi.fn(),
}));

vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({
  default: "/mock-maplibre-gl-worker.mjs",
}));

vi.mock("maplibre-gl", () => {
  class MockMap {
    private handlers: Record<string, Array<(...args: unknown[]) => void>> = {};
    addControl = vi.fn();
    addSource = vi.fn();
    addLayer = vi.fn();
    getSource = vi.fn(() => ({ setData: vi.fn() }));
    getCanvas = vi.fn(() => ({ style: { cursor: "" } }));
    flyTo = mockFlyTo;
    easeTo = mockEaseTo;
    fitBounds = vi.fn();
    remove = mockMapRemove;
    on = vi.fn((event: string, ...rest: unknown[]) => {
      const cb = rest[rest.length - 1] as (...args: unknown[]) => void;
      if (!this.handlers[event]) this.handlers[event] = [];
      this.handlers[event].push(cb);
      if (event === "load") {
        cb();
      }
    });
  }
  class MockNavControl { }
  class MockMarker {
    setLngLat = vi.fn(() => this);
    addTo = vi.fn(() => this);
    remove = vi.fn();
  }
  return {
    Map: MockMap,
    NavigationControl: MockNavControl,
    Marker: MockMarker,
    setWorkerUrl: vi.fn(),
    default: {
      Map: MockMap,
      NavigationControl: MockNavControl,
      Marker: MockMarker,
      setWorkerUrl: vi.fn(),
    },
  };
});

const MOCK_HEALTH = {
  status: "ok",
  version: "1.0.0-stage1",
  artifacts_loaded: true,
  artifact_count: 6,
  analytical_artifact_hashes: {},
  world_bank_disclosure_status: "PENDING_USER_DISCORD_DISCLOSURE",
};

const MOCK_OVERVIEW = {
  provenance: {
    source_datasets: ["lgu_sef_2009_2025.parquet"],
    reference_period: "FY2023",
    geographic_grain: "National sum of LGUs",
  },
  fy2023_summary: {
    fiscal_year: 2023,
    reporting_lgus: 1715,
    valid_execution_ratio_lgus: 1701,
    reported_sef_collections_php: 48369336876.37,
    reported_sef_expenditures_php: 33944596748.36,
    aggregate_cash_execution_ratio_pct: 70.18,
    median_lgu_cash_execution_ratio_pct: 80.93,
    net_unspent_sef_proxy_php: 14424740128.01,
    gross_positive_unspent_proxy_php: 17113255036.97,
    lgus_below_50pct_execution: 413,
    lgus_below_70pct_execution: 685,
    lgus_above_100pct_execution: 502,
    lgus_zero_execution_with_collections: 112,
    lgus_zero_collections: 12,
    lgus_negative_component_excluded: 2,
    general_administration_total_php: 22936041399.92,
    general_administration_share_of_total_exp_pct: 67.57,
    lgus_general_admin_ge_95pct: 745,
    positive_expenditure_lgus: 1593,
    direct_school_spending_total_php: 8782488638.87,
    direct_school_share_of_total_exp_pct: 25.87,
  },
  yearly_series_2018_2025: [
    {
      fiscal_year: 2023,
      is_preliminary: false,
      reporting_lgus: 1715,
      reported_sef_collections_php: 48369336876.37,
      reported_sef_expenditures_php: 33944596748.36,
      net_unspent_sef_proxy_php: 14424740128.01,
      gross_positive_unspent_proxy_php: 17113255036.97,
      aggregate_cash_execution_ratio_pct: 70.18,
      median_lgu_cash_execution_ratio_pct: 80.93,
    },
  ],
  warnings: {
    net_unspent_proxy: "Current-year net difference proxy. Not an audited closing cash balance.",
    carryover: "Values above 100% reflect prior-year carryovers.",
    general_administration_concentration: "Exploratory reporting-granularity flag (>=95%).",
  },
  world_bank_national_context: {
    source_id: "wb_phl_learning_poverty_brief_apr2024_v2",
    source_organization: "World Bank Group & UIS",
    title: "Philippines Learning Poverty Brief — April 2024, Version 2",
    document_id: "P179209",
    official_url: "https://example.org",
    geographic_grain: "National (Philippines)",
    national_context_only: true,
    joined_to_lgu_records: false,
    disclosure_status: "PENDING_USER_DISCORD_DISCLOSURE",
    indicators: {
      learning_poverty_pct: { all: 91.0, boys: 92.0, girls: 90.0, reference_period: "Pre-COVID", benchmarks: "" },
      learning_deprivation_pct: { all_table1: 90.4, all_narrative: 90.0, boys: 91.7, girls: 89.2, reference_period: "2019", benchmarks: "" },
      schooling_deprivation_pct: { all: 5.0, boys: 5.1, girls: 4.8, reference_period: "2017", benchmarks: "" },
      human_capital_index: { all: 0.52, boys: 0.49, girls: 0.54, reference_period: "2024" },
      learning_adjusted_years_of_schooling: { all: 7.5, boys: 7.2, girls: 7.8, reference_period: "2024" },
      primary_expenditure_per_child_ppp_usd: { all: 988, unit: "constant PPP$", reference_period: "2022", benchmarks: "" },
    },
    limitations: ["National-level context only."],
  },
};

const MOCK_REGIONAL = {
  provenance: {
    source_datasets: ["region_basic_ed_2004_2023.parquet"],
    reference_period: "FY2023 / SY 2022-23 / 2024 FLEMMS",
    geographic_grain: "Administrative Region (17 standard regions)",
  },
  warnings: {
    regional_grain: "Strictly regional grain (17 standard regions).",
    flemms_2024_break: "2024 FLEMMS uses revised methodology.",
  },
  region_count: 17,
  regions: [
    {
      region: "Region XI",
      geographic_grain: "Administrative Region",
      sef_fy2023: {
        fiscal_year: 2023,
        reporting_lgus: 54,
        reported_sef_collections_php: 1_900_000_000,
        reported_sef_expenditures_php: 1_007_000_000,
        net_unspent_sef_proxy_php: 893_270_000,
        aggregate_cash_execution_ratio_pct: 53.0,
        median_lgu_cash_execution_ratio_pct: 71.2,
        lgus_below_50pct: 6,
      },
      basic_education: {
        enrolment_reference_period: "SY 2022-2023",
        schools_reference_period: "SY 2023-2024",
        ner_elem_total_pct: 84.5,
        ner_jhs_total_pct: 68.2,
        ner_shs_total_pct: 48.1,
        csr_elem_total_pct: 94.0,
        csr_jhs_total_pct: 89.0,
        schools_elem_public_sy2023_24: 1700,
        teachers_public_elem_sy2022_23: 15000,
      },
      learning_and_literacy: {
        nat_g6_reference_period: "SY 2021-2022",
        nat_g10_g12_reference_period: "SY 2022-2023",
        flemms_reference_period: "2024",
        nat_g6_overall_mps: 43.2,
        nat_g6_math_mps: 37.5,
        nat_g6_english_mps: 42.1,
        nat_g10_overall_mps: 41.0,
        nat_g12_overall_mps: 42.3,
        basic_lit_2024_pct: 91.0,
        func_lit_2024_pct: 72.5,
        func_lit_2024_male_pct: 70.1,
        func_lit_2024_female_pct: 75.0,
      },
    },
    {
      region: "BARMM",
      geographic_grain: "Administrative Region",
      sef_fy2023: {
        fiscal_year: 2023,
        reporting_lgus: 124,
        reported_sef_collections_php: 65768350.78,
        reported_sef_expenditures_php: 53896837.81,
        net_unspent_sef_proxy_php: 11871512.97,
        aggregate_cash_execution_ratio_pct: 81.95,
        median_lgu_cash_execution_ratio_pct: 59.17,
        lgus_below_50pct: 50,
      },
      basic_education: {
        enrolment_reference_period: "SY 2022-2023",
        schools_reference_period: "SY 2023-2024",
        ner_elem_total_pct: 63.1,
        ner_jhs_total_pct: 35.82,
        ner_shs_total_pct: 17.41,
        csr_elem_total_pct: 90.24,
        csr_jhs_total_pct: 85.79,
        schools_elem_public_sy2023_24: 2253,
        teachers_public_elem_sy2022_23: 18741,
      },
      learning_and_literacy: {
        nat_g6_reference_period: "SY 2021-2022",
        nat_g10_g12_reference_period: "SY 2022-2023",
        flemms_reference_period: "2024",
        nat_g6_overall_mps: 37.32,
        nat_g6_math_mps: 30.97,
        nat_g6_english_mps: 35.99,
        nat_g10_overall_mps: 38.01,
        nat_g12_overall_mps: 38.49,
        basic_lit_2024_pct: 81.0,
        func_lit_2024_pct: 64.7,
        func_lit_2024_male_pct: 62.9,
        func_lit_2024_female_pct: 66.5,
      },
    },
  ],
};

const MOCK_LGUS = {
  provenance: { source_datasets: ["lgu_sef_2009_2025.parquet"], reference_period: "FY2023", geographic_grain: "LGU" },
  total: 1,
  page: 1,
  page_size: 20,
  total_pages: 1,
  warnings: { provincial_context: "Provincial poverty context — not municipality-specific poverty measurement." },
  items: [
    {
      lgu_id: "lanao del sur::bacolod kalawi::municipality",
      fiscal_year: 2023,
      region: "BARMM",
      province: "Lanao Del Sur",
      lgu_name: "Bacolod-Kalawi",
      lgu_type: "Municipality",
      reported_sef_collections_php: 0,
      reported_sef_expenditures_php: 0,
      net_unspent_sef_proxy_php: 0,
      current_year_cash_execution_ratio_pct: null,
      direct_school_spending_share_pct: null,
      general_administration_share_pct: null,
      general_administration_concentration_flag: false,
      zero_execution_flag: false,
      insufficient_data_flag: true,
      diagnostic_status: "Insufficient or anomalous data — Data validation required",
      peer_group_id: "CLUSTER_4",
      cv_2023_reliability_bracket: "> 0 but <=10",
    },
  ],
};

const MOCK_PEERS: PovertyPeersResponse = {
  provenance: { source_datasets: ["prov_poverty_typology_urban_rural_2018_2023.parquet"], reference_period: "FY2023", geographic_grain: "Provincial Poverty Context" },
  warnings: {
    provincial_context: "Provincial poverty context — not municipality-specific poverty measurement.",
    empty_clusters: "Clusters 1 and 2 have zero observed provinces in 2023.",
    minimum_peer_rule: "Minimum n >= 10 peers required.",
  },
  lgu_type_filter: "All",
  peer_groups: [
    {
      group_id: "CLUSTER_1",
      cluster_number: 1,
      label: "Cluster 1 (>= 50.0% family poverty; poorest tier)",
      is_ncr_contextual: false,
      observed_provinces_2023: 0,
      status: "no_2023_provinces",
      lgu_count: 0,
      total_rpt_sef_php: 0,
      total_sef_exp_php: 0,
      cash_execution_ratio_pct: { n: 0, sufficient_sample: false, median: null, p25: null, p75: null, iqr: null, mean: null, note: "No valid observations." },
      by_lgu_type: {},
      cv_2023_reliability_distribution: {},
      active_metric: { n: 0, sufficient_sample: false, median: null, p25: null, p75: null, iqr: null, mean: null, note: "No valid observations." },
    },
    {
      group_id: "NCR_CONTEXTUAL_CLUSTER_6",
      cluster_number: 6,
      label: "NCR District Context (All 4 NCR Districts in Cluster 6, <10% poverty)",
      is_ncr_contextual: true,
      observed_provinces_2023: 4,
      status: "active_ncr_contextual",
      lgu_count: 17,
      total_rpt_sef_php: 17399401928.11,
      total_sef_exp_php: 12487193707.56,
      cash_execution_ratio_pct: { n: 17, sufficient_sample: true, median: 82.03, p25: 55.0, p75: 102.0, iqr: 47.0, mean: 84.0, note: null },
      by_lgu_type: {},
      cv_2023_reliability_distribution: { "NCR District Context (Cluster 6)": 17 },
      active_metric: { n: 17, sufficient_sample: true, median: 82.03, p25: 55.0, p75: 102.0, iqr: 47.0, mean: 84.0, note: null },
    },
  ],
};

const MOCK_DIAGNOSTICS = {
  provenance: { source_datasets: ["lgu_sef_2009_2025.parquet"], reference_period: "FY2023", geographic_grain: "LGU" },
  parameters: { exec_threshold_pct: 50, ga_threshold_pct: 95, },
  is_exploratory_simulation: true,
  summary_counts: {
    total_lgus: 1715,
    below_exec_threshold: 413,
    zero_execution: 112,
    ga_concentration_flagged: 745,
    insufficient_data: 14,
    within_selected_reference_range: 620,
  },
  by_peer_group: [],
  sample_flagged_lgus: [
    {
      lgu_id: "davao del sur::davao city::city",
      lgu_name: "Davao City",
      province: "Davao Del Sur",
      region: "Region XI",
      lgu_type: "City",
      peer_group_id: "CLUSTER_6",
      current_year_cash_execution_ratio_pct: 42.5,
      direct_school_spending_share_pct: 2.0,
      general_administration_share_pct: 98.0,
      triggers: ["Cash execution < 50%", "General Administration >= 95%"],
      suggested_human_review: "Verify FDP Form 11 and LSB expenditure schedules.",
    },
  ],
  human_review_guidance: ["Thresholds are exploratory policy simulation parameters."],
  warnings: { human_oversight: "All diagnostic outputs require human review." },
};

const MOCK_LGU_DETAIL = {
  provenance: { source_datasets: ["lgu_sef_2009_2025.parquet"], reference_period: "FY2023", geographic_grain: "LGU" },
  lgu: {
    lgu_id: "davao del sur::davao city::city",
    fiscal_year: 2023,
    region: "Region XI",
    region_raw: "Region XI",
    province: "Davao Del Sur",
    lgu_name: "Davao City",
    lgu_type: "City",
    reported_sef_collections_php: 500000000,
    reported_sef_expenditures_php: 212500000,
    net_unspent_sef_proxy_php: 287500000,
    current_year_cash_execution_ratio_pct: 42.5,
    exceeds_100pct_carryover_note: false,
    direct_school_spending_php: 4250000,
    direct_school_spending_share_pct: 2.0,
    general_administration_php: 208250000,
    general_administration_share_pct: 98.0,
    general_administration_concentration_flag: true,
    zero_execution_flag: false,
    has_negative_component_flag: false,
    insufficient_data_flag: false,
    diagnostic_status: "Review Recommended",
    sre_total_current_operating_income_php: 12000000000,
    sre_unit_normalization_rule: "raw_nominal_php_2009_2025",
    poverty_peer_context: {
      peer_group_id: "CLUSTER_6",
      cluster_number: 6,
      cluster_label: "Cluster 6 (<10% family poverty)",
      is_ncr_contextual: false,
      provincial_fam_pov_pct_2023: 7.4,
      cv_2023_reliability_bracket: "> 20",
      peer_median_execution_pct: 78.99,
      peer_iqr_execution_pp: 45.7,
      peer_count: 659,
      warning: "Provincial poverty context — not municipality-specific.",
    },
    expenditure_components_php: { "General Administration": 208250000, "Elementary Schools": 4250000 },
    history_2018_2025: [
      { fiscal_year: 2023, is_preliminary: false, rpt_sef_php: 500000000, total_sef_exp_php: 212500000, net_unspent_proxy_php: 287500000, cash_execution_ratio_pct: 42.5, gen_admin_share_pct: 98.0 },
      { fiscal_year: 2025, is_preliminary: true, rpt_sef_php: 520000000, total_sef_exp_php: 200000000, net_unspent_proxy_php: 320000000, cash_execution_ratio_pct: 38.46, gen_admin_share_pct: 97.5 },
    ],
  },
  three_pillar_diagnostic: {
    pillar_1_cash_execution: {
      current_year_cash_execution_ratio_pct: 42.5,
      net_unspent_sef_proxy_php: 287500000,
      zero_execution_flag: false,
      exceeds_100pct_carryover_note: false,
      peer_median_execution_pct: 78.99,
      peer_iqr_execution_pp: 45.7,
    },
    pillar_2_reporting_disaggregation: {
      general_administration_share_pct: 98.0,
      general_administration_concentration_flag: true,
      direct_school_spending_share_pct: 2.0,
      reporting_note: "Reporting-granularity flag only.",
    },
    pillar_3_fiscal_scale_context: {
      sre_total_current_operating_income_php: 12000000000,
      sre_unit_normalization_rule: "raw_nominal_php_2009_2025",
      poverty_peer_context: {},
    },
  },
  calculation_explanation: {
    current_year_cash_execution_ratio_pct: "212,500,000 / 500,000,000 * 100 = 42.50%",
  },
  warnings: {
    human_oversight: "All diagnostic outputs require human review.",
  },
};

const BK_ID = "lanao del sur::bacolod kalawi::municipality";

const MOCK_TRIAGE_ITEM: TriageItem = {
  lgu_id: BK_ID,
  lgu_name: "Bacolod-Kalawi",
  lgu_type: "Municipality",
  province: "Lanao Del Sur",
  region: "BARMM",
  peer_group_id: "CLUSTER_4",
  peer_group_label: "Cluster 4",
  track: "hold_clinic",
  track_label: "Hold clinic",
  track_order: 2,
  severity: "high",
  urgency: "urgent",
  triggers: ["low_execution", "chronic_low_execution"],
  trigger_labels: ["Execution below the cutoff", "Chronic: below the cutoff FY2021-FY2023"],
  execution_pct: 12.5,
  ga_share_pct: 40,
  collections_php: 80_000_000,
  expenditures_php: 10_000_000,
  net_unspent_php: 70_000_000,
  peer_median_execution_pct: 61.2,
  peer_gap_pp: 48.7,
  peer_gap_php: 38_960_000,
  threshold_gap_php: 30_000_000,
  chronic: {
    window: "FY2021-FY2023",
    years_evaluated: 3,
    years_below_cutoff: 3,
    is_chronic: true,
    execution_by_year: { "2021": 10, "2022": 15, "2023": 12.5 },
  },
  rule_version: "sef-guard-rulebook-1.0.0",
  reason: "Executed 12.5% of FY2023 SEF collections, below the 50% cutoff, and below the cutoff in every year of FY2021-FY2023.",
};

const TRACK_SUMMARY = {
  check_filing: { label: "Check filing", lgus: 127, urgent: 113, net_unspent_php: 1e9, peer_gap_php: 0 },
  hold_clinic: { label: "Hold clinic", lgus: 300, urgent: 115, net_unspent_php: 9e9, peer_gap_php: 4e9 },
  fix_reporting: { label: "Fix reporting", lgus: 611, urgent: 0, net_unspent_php: 2e9, peer_gap_php: 0 },
  monitor: { label: "Monitor", lgus: 677, urgent: 0, net_unspent_php: 1e9, peer_gap_php: 0 },
};

const MOCK_TRIAGE: TriageListResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  sort_by: "peer_gap_php",
  summary: { total_lgus: 1715, chronic_lgus: 96, by_track: TRACK_SUMMARY },
  filtered_summary: { total_lgus: 1715, chronic_lgus: 96, by_track: TRACK_SUMMARY },
  total: 1,
  page: 1,
  page_size: 20,
  total_pages: 1,
  items: [MOCK_TRIAGE_ITEM],
};

const MOCK_FLOW: DecisionFlow = {
  rule_version: "sef-guard-rulebook-1.0.0",
  regions: [
    {
      region: "BARMM",
      lgus: 124,
      counts: {
        joint_clinic: 4,
        verify_filing: 50,
        peer_mentoring: 5,
        confirm_timing: 5,
        reporting_reconciliation: 50,
        routine_monitoring: 10,
      },
      clinic_unspent_php: 11_871_512,
      clinic_share: 4,
    },
    {
      region: "Region XI",
      lgus: 54,
      counts: {
        joint_clinic: 5,
        verify_filing: 0,
        peer_mentoring: 0,
        confirm_timing: 1,
        reporting_reconciliation: 25,
        routine_monitoring: 23,
      },
      clinic_unspent_php: 778_610_000,
      clinic_share: 5,
    },
  ],
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  questions: [],
  nodes: {
    all: { lgus: 1715, urgent: 228, unspent_php: 17.1e9 },
    report_incomplete: { lgus: 127, urgent: 113, unspent_php: 0.1e9 },
    report_complete: { lgus: 1588, urgent: 115, unspent_php: 17e9 },
    spent_enough: { lgus: 1288, urgent: 0, unspent_php: 6e9 },
    spent_below: { lgus: 300, urgent: 115, unspent_php: 11e9 },
    spent_next_year: { lgus: 35, urgent: 1, unspent_php: 0.3e9 },
    still_stuck: { lgus: 265, urgent: 114, unspent_php: 10.7e9 },
  },
  timing_verdicts_below: {},
  decisions: (
    [
      ["verify_filing", 127, "check"],
      ["routine_monitoring", 677, "ok"],
      ["reporting_reconciliation", 611, "report"],
      ["confirm_timing", 35, "timing"],
      ["peer_mentoring", 38, "help"],
      ["joint_clinic", 227, "help"],
    ] as const
  ).map(([id, lgus, kind]) => ({
    id,
    lgus,
    kind,
    urgent: 0,
    unspent_php: 1e9,
    label: `Action ${id}`,
    plain: "plain",
    who: "office",
    duration_days: 90,
    effort_person_days_each: 10,
    effort_person_days_total: 10 * lgus,
    verification_doc: "proof",
    legal_basis: "basis",
  })),
};

const MOCK_LGU_TRIAGE: LguTriageResponse = {
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  triage: MOCK_TRIAGE_ITEM,
  track_definition: {
    order: 2,
    label: "Hold clinic",
    verb: "Schedule a joint budget-execution clinic.",
    severity: "high",
    description: "Low execution",
  },
  counterfactuals: [
    {
      change: "raise_execution_to_cutoff",
      amount_php: 30_000_000,
      new_track: "monitor",
      text: "If verified FY2023 spending reaches 50% (PHP 40.0M total, PHP 30.0M more than reported), the track changes to Monitor.",
    },
  ],
  recommendation: {
    option_id: "joint_clinic",
    title: "Joint LSB–SDO budget-execution clinic",
    lead_office: "DepEd SDO with DILG",
    legal_basis: "DepEd-DBM-DILG-DOF JC No. 01, s. 2025",
    duration_days: 60,
    effort_person_days: 6,
    verification_doc: "Revised SEF budget and procurement plan",
    due_date: "2027-02-05",
    success_target: "FY2024 SEF execution at or above 62% (peer median or cutoff, whichever is higher).",
    why: ["Spent 12.0% of its FY2023 SEF; the rulebook cutoff is 50%.", "Below the cutoff in 3 of 3 years checked (FY2021–FY2023)."],
    confidence: "high",
    confidence_reason: "Three years of filings agree.",
    mentors: [],
    suggested_note: "Accepted the SEF-Guard recommendation: Joint LSB–SDO budget-execution clinic.",
  },
  decision_path: {
    decision: "joint_clinic",
    label: "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)",
    plain: "The money is really stuck.",
    who: "DepEd division office, DILG and the Local School Board",
    kind: "help",
    steps: [
      { n: 1, question: "Is the SEF report complete?", answer: "Yes", detail: "Collected PHP 50.0M, spent PHP 6.0M.", ends_with: null, reached: true },
      { n: 2, question: "Did it spend at least 50% of its SEF?", answer: "No", detail: "Spent 12.0%.", ends_with: null, reached: true },
      { n: 3, question: "Was the money just spent the next year?", answer: "No", detail: "0% of the unspent money was spent in FY2024.", ends_with: null, reached: true },
      { n: 4, question: "Is it a small, first-time gap?", answer: "No", detail: "Below 50% in 3 of 3 years.", ends_with: "joint_clinic", reached: true },
    ],
  },
  options: [
    {
      option_id: "joint_clinic",
      recommended: true,
      title: "Joint LSB–SDO budget-execution clinic",
      lead_office: "DepEd SDO with DILG",
      legal_basis: "DepEd-DBM-DILG-DOF JC No. 01, s. 2025",
      duration_days: 60,
      effort_person_days: 6,
      verification_doc: "Revised SEF budget and procurement plan",
      description: "Walk the LSB through the unspent balance.",
      expected_effect: "Clears the low-execution trigger if spending reaches the cutoff.",
    },
    {
      option_id: "peer_mentoring",
      recommended: false,
      title: "Peer mentoring",
      lead_office: "DILG Regional Office",
      legal_basis: "RA 7160 Sec. 272",
      duration_days: 90,
      effort_person_days: 4,
      verification_doc: "Mentoring visit report",
      description: "Pair with a well-executing peer LGU.",
      expected_effect: "Slower but builds capacity.",
    },
  ],
  cases: [],
  safeguards: ["Flags are signals for human review, never findings of wrongdoing."],
};

const MOCK_GEO: GeoLgusResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  source: { repository: "faeldon/philippines-json-maps", commit: "x", license: "MIT" },
  match_report: { lgus: 2, placed: 2, placed_pct: 100, gate_pct: 98, level: "lgu", methods: {}, unplaced_lgu_ids: [] },
  points: [
    {
      lgu_id: "lanao del sur::bacolod-kalawi::Municipality",
      lon: 124.1,
      lat: 7.9,
      province_psgc: 1903600000,
      lgu_name: "Bacolod-Kalawi",
      lgu_type: "Municipality",
      province: "Lanao Del Sur",
      region: "BARMM",
      track: "hold_clinic",
      urgency: "urgent",
      is_chronic: true,
      execution_pct: 33.3,
      peer_median_execution_pct: 82,
      peer_gap_php: 1_000_000,
      net_unspent_php: 2_000_000,
      collections_php: 3_000_000,
    },
    {
      lgu_id: "metro manila::manila city::City",
      lon: 120.98,
      lat: 14.6,
      province_psgc: 1303900000,
      lgu_name: "Manila City",
      lgu_type: "City",
      province: "Metro Manila",
      region: "NCR",
      track: "monitor",
      urgency: "routine",
      is_chronic: false,
      execution_pct: 80,
      peer_median_execution_pct: 82,
      peer_gap_php: 0,
      net_unspent_php: 10_000_000,
      collections_php: 50_000_000,
    },
  ],
};

const MOCK_PROVINCES: GeoProvincesResponse = { type: "FeatureCollection", features: [] };

const MOCK_REGION_PLAN: RegionPlanResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  region: "Region XI",
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  summary: {
    lgus: 4,
    collections_php: 1_200_000_000,
    expenditures_php: 560_000_000,
    execution_pct: 53.0,
    national_execution_pct: 70.2,
    unspent_php: 822_010_000,
    urgent: 2,
    chronic: 2,
    must_review: 3,
    quick_review: 1,
    skip: 0,
    clinics: 2,
    clinic_unspent_php: 776_510_000,
    team_person_days: 24,
    top3_unspent_share_pct: 100,
  },
  clinic_basis: "Every LGU whose money is really stuck gets a clinic: 2 in Region XI.",
  by_decision: [
    { id: "joint_clinic", label: "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)", lgus: 2, urgent: 2, unspent_php: 776_510_000, review: "must_review", who: "DepEd SDO, DILG & LSB", duration_days: 90, person_days: 20 },
    { id: "confirm_timing", label: "Confirm late payment, then close", lgus: 1, urgent: 0, unspent_php: 2_330_000, review: "must_review", who: "LGU treasurer & DepEd SDO", duration_days: 15, person_days: 1 },
    { id: "reporting_reconciliation", label: "Fix the report categories", lgus: 1, urgent: 0, unspent_php: 43_170_000, review: "quick_review", who: "LGU budget officer & DILG", duration_days: 30, person_days: 3 },
  ],
  national_counts: { joint_clinic: 300, verify_filing: 127, peer_mentoring: 55, confirm_timing: 44, reporting_reconciliation: 569, routine_monitoring: 620 },
  provinces: [{ province: "Davao Del Sur", lgus: 2, act: 1, clinics: 1, unspent_php: 783_760_000, collections_php: 950_000_000 }],
  findings: ["2 LGUs hold money that is really stuck and get LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)."],
  review_levels: { must_review: "Needs a decision", quick_review: "Report fixes", skip: "No action" },
  rows: [
    {
      rank: 1,
      lgu_id: "davao del sur::davao city::city",
      lgu_name: "Davao City",
      lgu_type: "City",
      province: "Davao Del Sur",
      decision: "joint_clinic",
      action: "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)",
      plain: "Run a 1-quarter LGCDD coaching cycle.",
      review: "must_review",
      review_label: "Needs a decision",
      review_check: "Ask the treasurer whether the balance is committed.",
      clinic_order: 1,
      urgent: true,
      chronic: true,
      years_below: 3,
      years_evaluated: 3,
      execution_pct: 22.3,
      peer_median_execution_pct: 80.5,
      collections_php: 950_000_000,
      unspent_php: 740_590_000,
      peer_gap_php: 550_000_000,
      ga_share_pct: 42.0,
      timing_verdict: null,
      reason: "Spent 22.3% of its FY2023 SEF; below 50% in 3 of 3 years.",
      answers: [{ question: "Q1. Did it spend below 50%?", answer: "Yes", detail: "22.3%" }],
      why: ["Below 50% in 3 of 3 years."],
      who: "DepEd SDO, DILG & LSB",
      duration_days: 90,
      effort_person_days: 10,
      due_date: "2027-03-10",
      proof: "Approved LSB SEF budget & APP",
      success_target: "Next year SEF >= 50%",
      mentor: null,
      first_check: "Verify LSB budget",
    },
    {
      rank: 2,
      lgu_id: "davao de oro::davao de oro::province",
      lgu_name: "Davao De Oro",
      lgu_type: "Province",
      province: "Davao De Oro",
      decision: "joint_clinic",
      action: "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)",
      plain: "Run a 1-quarter LGCDD coaching cycle.",
      review: "must_review",
      review_label: "Needs a decision",
      review_check: "Check provincial school board procurement schedule.",
      clinic_order: 2,
      urgent: true,
      chronic: true,
      years_below: 3,
      years_evaluated: 3,
      execution_pct: 27.0,
      peer_median_execution_pct: 79.0,
      collections_php: 49_000_000,
      unspent_php: 35_920_000,
      peer_gap_php: 25_000_000,
      ga_share_pct: 55.0,
      timing_verdict: null,
      reason: "Spent 27.0% of its FY2023 SEF; below 50% in 3 of 3 years.",
      answers: [{ question: "Q1. Did it spend below 50%?", answer: "Yes", detail: "27.0%" }],
      why: ["Below 50% in 3 of 3 years."],
      who: "DepEd SDO, DILG & LSB",
      duration_days: 90,
      effort_person_days: 10,
      due_date: "2027-03-10",
      proof: "Approved LSB SEF budget & APP",
      success_target: "Next year SEF >= 50%",
      mentor: null,
      first_check: "Verify LSB budget",
    },
    {
      rank: 3,
      lgu_id: "davao oriental::san isidro::municipality",
      lgu_name: "San Isidro",
      lgu_type: "Municipality",
      province: "Davao Oriental",
      decision: "confirm_timing",
      action: "Confirm late payment, then close",
      plain: "Confirm FY2024 carryover.",
      review: "must_review",
      review_label: "Needs a decision",
      review_check: "Check FY2024 SEF books.",
      clinic_order: null,
      urgent: false,
      chronic: false,
      years_below: 1,
      years_evaluated: 3,
      execution_pct: 45.6,
      peer_median_execution_pct: 78.0,
      collections_php: 4_300_000,
      unspent_php: 2_330_000,
      peer_gap_php: 1_400_000,
      ga_share_pct: 30.0,
      timing_verdict: "likely_timing",
      reason: "Spent 45.6% in FY2023; reaches 68.1% with FY2024.",
      answers: [{ question: "Q3. Spent next year?", answer: "Yes", detail: "68.1%" }],
      why: ["Timing carryover."],
      who: "LGU treasurer & DepEd SDO",
      duration_days: 15,
      effort_person_days: 1,
      due_date: "2026-12-25",
      proof: "Year-end SEF utilization report",
      success_target: "Books confirm payment",
      mentor: null,
      first_check: "Check FY2024 books",
    },
    {
      rank: 4,
      lgu_id: "davao del sur::davao del sur::province",
      lgu_name: "Davao Del Sur",
      lgu_type: "Province",
      province: "Davao Del Sur",
      decision: "reporting_reconciliation",
      action: "Fix the report categories",
      plain: "Itemize SEF report by school category.",
      review: "quick_review",
      review_label: "Report fixes",
      review_check: "Approve unless already itemized.",
      clinic_order: null,
      urgent: false,
      chronic: false,
      years_below: 0,
      years_evaluated: 3,
      execution_pct: 63.3,
      peer_median_execution_pct: 79.0,
      collections_php: 117_000_000,
      unspent_php: 43_170_000,
      peer_gap_php: 18_000_000,
      ga_share_pct: 100.0,
      timing_verdict: null,
      reason: "100.0% of spending is under General Administration (limit 95%).",
      answers: [{ question: "Q2. Reporting lump-sum?", answer: "Yes", detail: "100%" }],
      why: ["GA >= 95%."],
      who: "LGU budget officer & DILG",
      duration_days: 30,
      effort_person_days: 3,
      due_date: "2027-01-09",
      proof: "Itemized FDP Form 11",
      success_target: "Itemized report filed",
      mentor: null,
      first_check: "Check FDP Form 11",
    },
  ],
  caveats: ["An action is a prompt to verify, never a finding of wrongdoing."],
};

describe("SEF-Guard Five-Step Workspace", () => {
  // Steps are lazy-loaded in the app; import them once up front so each test measures the UI, not module transforms.
  beforeAll(async () => {
    await Promise.all([
      import("../features/gis-workbench/GisDssWorkbenchView"),
      import("../features/case-file/CaseFileView"),
      import("../features/lab/NationalPolicyLabView"),
      import("../features/lgu-explorer/LguProfileDrawer"),
    ]);
  }, 60000);

  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(api, "getHealth").mockResolvedValue(MOCK_HEALTH);
    vi.spyOn(api, "getOverview").mockResolvedValue(MOCK_OVERVIEW);
    vi.spyOn(api, "getRegionalContext").mockResolvedValue(MOCK_REGIONAL);
    vi.spyOn(api, "getLgus").mockResolvedValue(MOCK_LGUS);
    vi.spyOn(api, "getLguDetail").mockResolvedValue(MOCK_LGU_DETAIL);
    vi.spyOn(api, "getPovertyPeers").mockResolvedValue(MOCK_PEERS);
    vi.spyOn(api, "getDiagnostics").mockResolvedValue(MOCK_DIAGNOSTICS);
    vi.spyOn(api, "getTriage").mockResolvedValue(MOCK_TRIAGE);
    vi.spyOn(api, "getLguTriage").mockResolvedValue(MOCK_LGU_TRIAGE);
    vi.spyOn(api, "getDecisionFlow").mockResolvedValue(MOCK_FLOW);
    const savedMap = new Map<string, SavedDecision>();
    vi.spyOn(api, "getRegionPlan").mockImplementation(async (_reg, exec = 50, ga = 95, capacityDays = null) => {
      const constrained = capacityDays !== null && capacityDays < 24;
      return {
        ...MOCK_REGION_PLAN,
        thresholds: { exec_threshold_pct: exec, ga_threshold_pct: ga },
        capacity_summary: constrained
          ? {
            capacity_days_budget: capacityDays ?? 24,
            allocated_priority_ta_days: 10,
            is_constrained: true,
            priority_ta_person_days_total: 20,
            team_person_days_total: 24,
            wave_1_lgus: 1,
            wave_2_lgus: 1,
            wave_1_person_days: 10,
            wave_1_unspent_php: 740_590_000,
            wave_1_share_of_priority_unspent_pct: 95.4,
            wave_1_share_of_region_unspent_pct: 90.1,
          }
          : {
            capacity_days_budget: 24,
            allocated_priority_ta_days: 20,
            is_constrained: false,
            priority_ta_person_days_total: 20,
            team_person_days_total: 24,
            wave_1_lgus: 2,
            wave_2_lgus: 0,
            wave_1_person_days: 20,
            wave_1_unspent_php: 776_510_000,
            wave_1_share_of_priority_unspent_pct: 100,
            wave_1_share_of_region_unspent_pct: 94.5,
          },
        rows: MOCK_REGION_PLAN.rows.map((r, idx) => ({
          ...r,
          ta_bucket: r.decision === "joint_clinic" ? "deploy_ta" : "verify_reporting",
          wave: r.decision === "joint_clinic" ? (constrained && idx === 1 ? "wave_2" : "wave_1") : null,
          saved_decision: savedMap.get(r.lgu_id) ?? null,
        })),
      };
    });
    vi.spyOn(api, "saveDecision").mockImplementation(async (lguId, body) => {
      const rec: SavedDecision = {
        lgu_id: lguId,
        region: "Region XI",
        status: body.status,
        override_action: body.override_action ?? null,
        rationale: body.rationale ?? "",
        reviewer_role: body.reviewer_role ?? "DILG Regional Office (LGCDD)",
        exec_threshold_pct: body.exec_threshold_pct ?? 50,
        ga_threshold_pct: body.ga_threshold_pct ?? 95,
        updated_at: "2026-12-10T01:00:00Z",
      };
      savedMap.set(lguId, rec);
      return rec;
    });
    vi.spyOn(api, "deleteDecision").mockImplementation(async (lguId) => {
      const existed = savedMap.delete(lguId);
      return { lgu_id: lguId, deleted: existed };
    });
    // Default: map positions not built -> the Situation Map falls back to the 17-region map.
    vi.spyOn(api, "getGeoLgus").mockRejectedValue(new ApiError(503, "not built"));
    vi.spyOn(api, "getGeoProvinces").mockRejectedValue(new ApiError(503, "not built"));
  });

  it("Situation Map: starts on the whole Philippines, focuses Region XI on demand, renders Policy Mandate, filters layers, hands off to Region Action Plan, and cleans up on unmount", async () => {
    mockMapRemove.mockClear();
    mockFlyTo.mockClear();
    const { unmount } = render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());

    // Compact 2-step top bar & Policy Mandate Strip
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(nav).getByRole("button", { name: /Region Map/i })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: /Region Action Plan/i })).toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: /Priorities/i })).not.toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: /Options/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Open cases/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "DILG Regional Planner" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("region", { name: "Policy mandate" })).toHaveTextContent(/SEF-TAP/i);

    // Starts on the whole Philippines; picking a region focuses it
    const regionSelect = screen.getByLabelText(/Region to work on/i) as HTMLSelectElement;
    expect(regionSelect.value).toBe("");
    fireEvent.change(regionSelect, { target: { value: "Region XI" } });
    expect(regionSelect.value).toBe("Region XI");

    // Map controls start folded so the map owns the screen; one click opens them
    fireEvent.click(screen.getByRole("button", { name: /Expand left command panel/i }));
    expect(screen.getByRole("heading", { name: "Map controls" })).toBeInTheDocument();
    expect(screen.getByText(/NAMRIA \/ PSA \/ UN OCHA/i)).toBeInTheDocument();
    expect(await screen.findByLabelText("Region colour legend")).toBeInTheDocument();
    expect(getExecutionSeverity(30, 50).hex).toBe(SEVERITY_5STEP_HEX[0]);
    expect(getExecutionSeverity(95, 50).hex).toBe(SEVERITY_5STEP_HEX[4]);
    expect(getSeverity5Step(41, [40, 44, 47, 50]).hex).toBe(SEVERITY_5STEP_HEX[1]);

    // Region-aware queue badge, 3 DILG routing buckets, and Selected Region Intelligence panel
    expect(await screen.findByText(/Queue: 1 LGUs in Region XI/i)).toBeInTheDocument();
    const intel = screen.getByLabelText("Selected Region Intelligence");
    expect(within(intel).getByLabelText("DILG operational routing buckets")).toHaveTextContent(/Deploy LGCDD Coaching/i);
    expect(screen.getByRole("button", { name: /Open Region XI TA Action Plan/i })).toBeInTheDocument();

    // Cutoff preset + slider recount via /api/diagnostics
    fireEvent.click(screen.getByRole("button", { name: /^Strict/i }));
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 75 }))
    );
    fireEvent.change(screen.getByLabelText("Spending cutoff"), { target: { value: "65" } });
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 65 }))
    );
    expect(screen.getByRole("button", { name: /Rule settings: spending cutoff 65%, General Administration cutoff 95%/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Rule settings:/i }));
    fireEvent.click(screen.getByRole("button", { name: /Reset to 50% \/ 95%/i }));
    expect(screen.getByRole("button", { name: /Rule settings: spending cutoff 50%/i })).toBeInTheDocument();

    for (const layer of [/SEF Collections \(₱\)/i, /Grade 6 NAT \(MPS\)/i, /2024 FLEMMS \(%\)/i, /SHS NER \(%\)/i, /SEF Execution \(%\)/i]) {
      const btn = screen.getByRole("button", { name: layer });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
    }

    // Track filter
    fireEvent.change(screen.getByLabelText("Filter by Decision 1 action"), { target: { value: "joint_clinic" } });
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ decision: "joint_clinic" }))
    );

    // 1-click Region Action Plan handoff from Selected Region Intelligence
    fireEvent.click(screen.getByRole("button", { name: /Open Region XI TA Action Plan/i }));
    const plan = await screen.findByLabelText("Region plan");
    expect(within(plan).getByText(/Region XI: what to do with each of its 4 LGUs/i)).toBeInTheDocument();

    unmount();
    expect(mockMapRemove).toHaveBeenCalled();
  }, 40000);

  it("Policy Evidence Appendices: renders National Summary, Fair Poverty Peers, and Regional Education sub-tabs", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Region Action Plan/i }));
    expect(await screen.findByText(/Policy Evidence Appendices:/i)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("tab", { name: /National Summary/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "National Intelligence Overview" })).toBeInTheDocument()
    );
    expect(screen.getByText("Aggregate Cash Execution Ratio")).toBeInTheDocument();
    expect(screen.getAllByText(/25\.87%/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/413 LGUs < 50%/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/745 of 1,593 LGUs/i)).toBeInTheDocument();
    expect(screen.getByText(/National-Level Contextual Reference Only/i)).toBeInTheDocument();
    expect(screen.getByText("91%")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Fair Poverty Peers/i }));
    await waitFor(() => expect(screen.getAllByText(/Empty in 2023/i).length).toBeGreaterThanOrEqual(1));
    expect(screen.getByText(/NCR Separate Context/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Regional Education/i }));
    await waitFor(() => expect(screen.getByText(/2024 FLEMMS uses a revised methodology/i)).toBeInTheDocument());
    expect(screen.getByLabelText("Standardized Workflow Navigation")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /SEF-Guard Home/i }));
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
  });

  it("Data & Downloads: renders integrity console, dataset catalog, policy links, and the case register export", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Region Action Plan/i }));
    fireEvent.click(await screen.findByRole("tab", { name: /Data & Downloads/i }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Data & Policy Library" })).toBeInTheDocument());
    expect(screen.getByLabelText("Live FastAPI Backend and Reproducible Integrity Console")).toBeInTheDocument();
    expect(screen.getByText(/Verified Dataset Catalog \(6 Categories\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download National Brief/i })).toBeInTheDocument();
    const csv = screen.getByRole("link", { name: /Download TA Decisions \(CSV\)/i });
    expect(csv.getAttribute("href")).toMatch(/\/api\/dss\/decisions\/export\.csv$/);
    const worldBankPdfUrl =
      "https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf";
    expect(
      screen.getAllByRole("link").find((link) => link.getAttribute("href") === worldBankPdfUrl)
    ).toBeInTheDocument();
  });

  it("shows clear backend connection error state without mock fallback when overview fails", async () => {
    vi.spyOn(api, "getOverview").mockRejectedValue(new Error("Unable to connect to SEF-Guard backend"));
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Region Action Plan/i }));
    fireEvent.click(await screen.findByRole("tab", { name: /National Summary/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/Backend Data Unavailable/i)).toBeInTheDocument();
  });

  it("Read-Only Evidence Dossier (Case File): zero write forms/inputs, shows header, Q1-Q4, 5 legal URLs, and returns via Back", async () => {
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));

    const dossierHeader = await screen.findByLabelText("Read-Only LGU Verification Dossier");
    expect(within(dossierHeader).getByText(/READ-ONLY EVIDENCE DOSSIER · RECORD DECISIONS IN REGIONAL TA PLAN/i)).toBeInTheDocument();
    expect(within(dossierHeader).getByText(/RA 11292 Cluster:/i)).toBeInTheDocument();
    expect(within(dossierHeader).getByRole("link", { name: /Download LGU PDF/i })).toBeInTheDocument();

    const path = await screen.findByLabelText("How we decided");
    expect(within(path).getByText(/Q3. Was the money just spent the next year/)).toBeInTheDocument();
    expect(within(path).getByText(/the track changes to Monitor/i)).toBeInTheDocument();

    const legalSec = screen.getByLabelText("Statutory Basis and Official References");
    for (const urlPart of [
      "ra_7160_1991.html",
      "joint-circular-no-1-s-2025",
      "ra_11292_2019.html",
      "ra_12009_2024.html",
      "fdpp.dilg.gov.ph/fdpp/about",
    ]) {
      expect(
        within(legalSec)
          .getAllByRole("link")
          .some((a) => (a.getAttribute("href") ?? "").includes(urlPart))
      ).toBe(true);
    }

    const noteCard = screen.getByLabelText("View-only LGU evidence");
    expect(within(noteCard).getByText(/All decisions and the signed A4 PDF live in one place/i)).toBeInTheDocument();

    // Zero interactive write controls, forms, inputs, textareas, or selects inside the visible dossier pane
    const mainEl = screen.getByRole("main");
    const visibleDossier = mainEl.querySelector('div[class*="sef-step-3d"]') as HTMLElement;
    expect(visibleDossier.querySelectorAll("form, input, textarea, select").length).toBe(0);
    expect(screen.queryByRole("button", { name: /Approve this decision and open the case/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Options")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Open case$/i })).not.toBeInTheDocument();

    // Context-aware return button goes straight back to the map it came from (national start)
    fireEvent.click(within(dossierHeader).getByRole("button", { name: /Back to Philippines Map/i }));
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
  });

  it("Universal Back-to-Previous-State Navigation: restores Map -> Region Plan -> Evidence Tab -> Dossier -> Back -> Back, and Citizen View -> Back", async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());

    // Step 1 (Region XI Map) -> Step 2 (Region XI Action Plan)
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Region Action Plan/i }));
    expect(await screen.findByLabelText("Region plan")).toBeInTheDocument();

    // Step 2 (Action Plan) -> Fair Poverty Peers sub-tab
    fireEvent.click(screen.getByRole("tab", { name: /Fair Poverty Peers/i }));
    await waitFor(() => expect(screen.getByText(/NCR Separate Context/i)).toBeInTheDocument());

    // Step 2 (Fair Poverty Peers) -> Citizens View -> Back to Fair Poverty Peers
    fireEvent.click(screen.getByRole("button", { name: "Citizen View" }));
    expect(await screen.findByRole("heading", { name: /Is my town spending its school money\?/i })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /Back to Fair Poverty Peers/i })[0]);
    await waitFor(() => expect(screen.getByText(/NCR Separate Context/i)).toBeInTheDocument());

    // Back from Fair Poverty Peers -> Region XI Action Plan -> Back -> the national map it started on
    fireEvent.click(screen.getAllByRole("button", { name: /Back to Region XI Action Plan/i })[0]);
    await waitFor(() => expect(screen.getByLabelText("Region plan")).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole("button", { name: /Back to Philippines Map/i })[0]);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
    expect((screen.getByLabelText(/Region to work on/i) as HTMLSelectElement).value).toBe("");
  }, 40000);

  it("Guide: opens from the Guide button, advances 3D choreography across stops cleanly, and writes nothing", async () => {
    const saveSpy = vi.spyOn(api, "saveDecision");
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
    expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Start guided tour/i }));
    const guide = await screen.findByRole("dialog", { name: "Guided tour" });
    expect(within(guide).getByText(/Welcome · SEF-Guard/i)).toBeInTheDocument();
    expect(within(guide).getByText(/3D Camera/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    const g1 = screen.getByRole("dialog", { name: "Guided tour" });
    expect(g1).toHaveTextContent(/1 · The national picture/i);
    // Every stop explains itself in three plain parts
    expect(g1).toHaveTextContent(/What you're looking at/i);
    expect(g1).toHaveTextContent(/Why it matters/i);
    expect(g1).toHaveTextContent(/Try this/i);

    // Stop 2 flies into Region XI and focuses it (the rest of the country dims)
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("dialog", { name: "Guided tour" })).toHaveTextContent(/2 · Zoom into one region/i);
    await waitFor(() => expect((screen.getByLabelText(/Region to work on/i) as HTMLSelectElement).value).toBe("Region XI"));

    for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getByLabelText("Region plan")).toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Guided tour" })).toHaveTextContent(/5 · Public accountability/i);

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument());
    expect(saveSpy).not.toHaveBeenCalled();
  }, 40000);

  it("Situation Map (terrain): one column per LGU, track legend filters, plan overlay, and region-aware queue badge", async () => {
    vi.spyOn(api, "getGeoLgus").mockResolvedValue(MOCK_GEO);
    vi.spyOn(api, "getGeoProvinces").mockResolvedValue(MOCK_PROVINCES);
    render(<App />);
    await waitFor(() => expect(screen.getByLabelText("3D terrain map with one column per LGU")).toBeInTheDocument());

    fireEvent.change(screen.getByLabelText(/Region to work on/i), { target: { value: "Region XI" } });
    fireEvent.click(screen.getByRole("button", { name: /Expand left command panel/i }));
    const legend = screen.getByLabelText("Interactive Map Color-Coding Legend");
    expect(within(legend).getByText(/2 of 2 LGUs placed/i)).toBeInTheDocument();
    const holdBtn = within(legend).getByRole("button", { name: /LGCDD TA & SEFIP Coaching/i });
    fireEvent.click(holdBtn);
    expect(holdBtn).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ decision: "joint_clinic" })));

    fireEvent.click(screen.getByRole("button", { name: /Show only the clinic plan/i }));
    await waitFor(() => expect(api.getRegionPlan).toHaveBeenCalledWith("Region XI", 50, 95));

    fireEvent.click(screen.getByRole("button", { name: /Satellite/i, pressed: false }));
    expect(screen.getByRole("button", { name: /Show dark terrain/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Switch to flat 2D map/i }));
    expect(screen.getByRole("button", { name: /Switch to 3D terrain/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "17 regions" }));
    expect(screen.getByRole("button", { name: /SEF Execution \(%\)/i })).toBeInTheDocument();
  }, 40000);

  it("Citizen View toggle: 1-click toggle shows plain-language public scorecard with sources and toggles back cleanly", async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: "Citizen View" }));
    expect(await screen.findByRole("heading", { name: /Is my town spending its school money\?/i })).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Type a city, municipality or province/i), { target: { value: "Bacolod" } });
    fireEvent.click(await screen.findByRole("button", { name: /Bacolod-Kalawi/i }));
    const card = await screen.findByLabelText("Town scorecard");
    expect(within(card).getByRole("heading", { name: /Bacolod-Kalawi: Spent less than half/i })).toBeInTheDocument();
    expect(within(card).getByText(/not proof of wrongdoing/i)).toBeInTheDocument();
    expect(screen.getByLabelText("How to take part")).toHaveTextContent(/parents-teachers federation/i);
    const sources = screen.getByLabelText("Sources");
    expect(within(sources).getByRole("link", { name: /RA 7160 \(Local Government Code\), Sec\. 235/ })).toHaveAttribute(
      "href",
      expect.stringContaining("lawphil.net")
    );

    fireEvent.click(screen.getByRole("button", { name: "DILG Regional Planner" }));
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
  }, 40000);

  it("Region Action Plan: displays Region XI plan, persists Approve/Change/Skip to backend, and links PDF export", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Region Action Plan/i }));

    const plan = await screen.findByLabelText("Region plan");
    expect(within(plan).getByText(/Region XI: what to do with each of its 4 LGUs/i)).toBeInTheDocument();
    expect(within(plan).getByText(/Reviewed 0 of 4 LGUs that need a person/i)).toBeInTheDocument();
    expect(within(plan).getAllByRole("link", { name: /Download Complete Regional TA Plan \(PDF\)/i })[0]).toHaveAttribute(
      "href",
      expect.stringContaining("/api/dss/region-plan.pdf?region=Region+XI")
    );

    fireEvent.click(within(plan).getByRole("button", { name: /Approve LGCDD Technical Assistance & SEFIP Coaching \(1 Quarter\) for Davao City/i }));
    expect(within(plan).getByText(/Reviewed 1 of 4 LGUs that need a person/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.saveDecision).toHaveBeenCalledWith(
        "davao del sur::davao city::city",
        expect.objectContaining({ status: "approve" })
      )
    );

    // Server-side Team Capacity Wave selector (50% = 12d -> Wave 1 vs Wave 2)
    fireEvent.click(within(plan).getByRole("button", { name: /50% \(12d\)/i }));
    await waitFor(() => expect(api.getRegionPlan).toHaveBeenCalledWith("Region XI", 50, 95, 12));
    expect(await within(plan).findByText(/Wave 1 \(Now\)/i)).toBeInTheDocument();
    expect(within(plan).getByText(/Wave 2 \(Next Quarter\)/i)).toBeInTheDocument();

    // 3-bucket routing filter pills
    const actionTable = within(plan).getByRole("table", { name: "Region action list" });
    fireEvent.click(within(plan).getByRole("button", { name: /Verify & Fix Reporting \(2\)/i }));
    expect(within(actionTable).getByText("San Isidro")).toBeInTheDocument();
    expect(within(actionTable).getAllByText("Davao Del Sur").length).toBeGreaterThanOrEqual(1);
    expect(within(actionTable).queryByText("Davao City")).not.toBeInTheDocument();

    fireEvent.change(within(plan).getByLabelText(/Change the action for San Isidro/i), { target: { value: "joint_clinic" } });
    expect(within(plan).getByText(/Reviewed 2 of 4 LGUs that need a person/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.saveDecision).toHaveBeenCalledWith(
        "davao oriental::san isidro::municipality",
        expect.objectContaining({ status: "change", override_action: "joint_clinic" })
      )
    );

    fireEvent.click(within(plan).getByRole("button", { name: /Skip Davao Del Sur/i }));
    expect(within(plan).getByText(/Reviewed 3 of 4 LGUs that need a person/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.saveDecision).toHaveBeenCalledWith(
        "davao del sur::davao del sur::province",
        expect.objectContaining({ status: "skip" })
      )
    );

    // Reset persists via DELETE /api/dss/decisions/{lgu_id}
    const resetBtn = within(plan).getByRole("button", { name: /Reset decision for Davao Del Sur/i });
    await waitFor(() => expect(resetBtn).not.toBeDisabled());
    fireEvent.click(resetBtn);
    await waitFor(() =>
      expect(api.deleteDecision).toHaveBeenCalledWith("davao del sur::davao del sur::province", expect.any(String))
    );
    expect(within(plan).getByText(/Reviewed 2 of 4 LGUs that need a person/i)).toBeInTheDocument();
  });
});
