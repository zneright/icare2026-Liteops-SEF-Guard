/** Vitest + React Testing Library suite for the five-step SEF-Guard workspace.
 * Uses isolated mock fixtures; never touches backend artifacts.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { api, ApiError } from "../lib/api";
import { getExecutionSeverity, getSeverity5Step, SEVERITY_5STEP_HEX } from "../lib/severityScale";
import type { GeoLgusResponse, GeoProvincesResponse, PlanCurveResponse, RegionPlanResponse, SensitivityResponse, CaseRecord, ClinicPlanResponse, DecisionFlow, LguTriageResponse, ValidationResponse, PovertyPeersResponse, TriageItem, TriageListResponse } from "../types/api";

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
      region: "Region XI",
      lgus: 3,
      counts: {
        joint_clinic: 1,
        verify_filing: 0,
        peer_mentoring: 0,
        confirm_timing: 1,
        reporting_reconciliation: 1,
        routine_monitoring: 0,
      },
      clinic_unspent_php: 740_590_000,
      clinic_share: 1,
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
    label: "SEF Help Clinic (90 days)",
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

const MOCK_CASE: CaseRecord = {
  case_id: "SEF-20261207-ABC123",
  lgu_id: BK_ID,
  lgu_name: "Bacolod-Kalawi",
  region: "BARMM",
  track: "hold_clinic",
  chosen_option: "joint_clinic",
  status: "open",
  assigned_office: "DepEd SDO Lanao del Sur",
  due_date: "2027-03-31",
  disposition: null,
  checklist: [],
  notes: "",
  rule_version: "sef-guard-rulebook-1.0.0",
  exec_threshold_pct: 50,
  ga_threshold_pct: 95,
  created_at: "2026-12-07T01:00:00+00:00",
  updated_at: "2026-12-07T01:00:00+00:00",
};

const EMPTY_CASES = {
  total: 0,
  status_counts: { open: 0, verifying: 0, clinic_scheduled: 0, resolved: 0, validated: 0 },
  items: [],
};

const PLAN_ROW = {
  ...MOCK_TRIAGE_ITEM,
  is_chronic: true,
  priority_value_php: 38_960_000,
  rank: 1,
  why_selected: "chronic, urgent, PHP 38.96M below the poverty-peer median",
};

const MOCK_PLAN: ClinicPlanResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  inputs: { clinics: 40, region_cap: null, rule: "peer_gap", rule_label: "Pesos below the poverty-peer median", chronic_first: true, region: null },
  ordering: ["Chronic", "Urgent (high backlog or chronic)", "Pesos below the poverty-peer median"],
  summary: {
    eligible_lgus: 300,
    selected_lgus: 40,
    unused_clinics: 0,
    waiting_lgus: 260,
    region_cap_skipped: 0,
    chronic_selected: 40,
    urgent_selected: 40,
    priority_value_covered_php: 2_960_000_000,
    priority_value_total_php: 7_900_000_000,
    priority_value_covered_pct: 37.5,
    net_unspent_covered_php: 4_100_000_000,
    regions_covered: 15,
    effort_person_days: 400,
    clinic_duration_days: 90,
  },
  selected: [PLAN_ROW],
  next_in_line: [{ ...PLAN_ROW, lgu_id: "x::taguig::city", lgu_name: "Taguig City", rank: undefined, why_waiting: "Capacity reached" }],
  by_region: [{ region: "BARMM", eligible: 20, selected: 4, priority_value_php: 1e8 }],
  filing_checks: { lgus: 127, note: "Check filing first (desk verification with BLGF); these do not use clinic capacity.", top: [] },
  caveats: ["A planning aid."],
};

const MOCK_VALIDATION: ValidationResponse = {
  question: "Of the LGUs each rule flags on FY2023 data, how many still executed below 50% in FY2024?",
  base_year: 2023,
  outcome_year: 2024,
  thresholds: { exec_threshold_pct: 50, ga_threshold_pct: 95 },
  evaluated_lgus: 1600,
  excluded_lgus: 115,
  outcome_base_rate_pct: 14.2,
  rules: [
    {
      rule_id: "below_cutoff",
      label: "FY2023 execution below the cutoff (any LGU)",
      flagged_lgus: 400,
      flagged_still_below_pct: 37.0,
      unflagged_below_pct: 8.8,
      lift: 4.21,
      precision_pct: 37.0,
      recall_pct: 62.0,
      confusion: { tp: 148, fp: 252, fn: 106, tn: 1094 },
    },
  ],
  caveats: ["Persistence check, not a causal evaluation of any intervention."],
  rule_version: "sef-guard-rulebook-1.0.0",
};

const MOCK_SENSITIVITY: SensitivityResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  points: [30, 40, 50, 60].map((c) => ({
    exec_threshold_pct: c,
    by_track: { check_filing: 127, hold_clinic: 99 + (c - 30) * 7, fix_reporting: 600, monitor: 889 - (c - 30) * 7 },
    urgent: 100,
    chronic: 50,
  })),
};

const MOCK_CURVE: PlanCurveResponse = {
  rule_version: "sef-guard-rulebook-1.0.0",
  eligible_lgus: 300,
  priority_value_total_php: 7_900_000_000,
  milestones: { pct_50: 7, pct_80: 24, pct_90: 41 },
  points: [0, 20, 40, 60].map((n) => ({
    clinics: n,
    lgus: n,
    priority_value_covered_php: n * 150_000_000,
    priority_value_covered_pct: Math.min(100, n * 2),
    net_unspent_covered_php: n * 200_000_000,
  })),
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
    lgus: 3,
    collections_php: 1_000_000_000,
    expenditures_php: 530_000_000,
    execution_pct: 53.0,
    national_execution_pct: 70.2,
    unspent_php: 786_090_000,
    urgent: 1,
    chronic: 1,
    must_review: 2,
    quick_review: 1,
    skip: 0,
    clinics: 1,
    clinic_unspent_php: 740_590_000,
    team_person_days: 14,
    top3_unspent_share_pct: 100,
  },
  clinic_basis: "Every LGU whose money is really stuck gets a clinic: 1 in Region XI.",
  by_decision: [
    { id: "joint_clinic", label: "SEF Help Clinic (90 days)", lgus: 1, urgent: 1, unspent_php: 740_590_000, review: "must_review", who: "DepEd SDO, DILG & LSB", duration_days: 90, person_days: 10 },
    { id: "confirm_timing", label: "Confirm late payment, then close", lgus: 1, urgent: 0, unspent_php: 2_330_000, review: "must_review", who: "LGU treasurer & DepEd SDO", duration_days: 15, person_days: 1 },
    { id: "reporting_reconciliation", label: "Fix the report categories", lgus: 1, urgent: 0, unspent_php: 43_170_000, review: "quick_review", who: "LGU budget officer & DILG", duration_days: 30, person_days: 3 },
  ],
  national_counts: { joint_clinic: 300, verify_filing: 127, peer_mentoring: 55, confirm_timing: 44, reporting_reconciliation: 569, routine_monitoring: 620 },
  provinces: [{ province: "Davao Del Sur", lgus: 2, act: 1, clinics: 1, unspent_php: 783_760_000, collections_php: 950_000_000 }],
  findings: ["1 LGU holds money that is really stuck and gets an SEF Help Clinic."],
  review_levels: { must_review: "Needs a decision", quick_review: "Report fixes", skip: "No action" },
  rows: [
    {
      rank: 1,
      lgu_id: "davao del sur::davao city::city",
      lgu_name: "Davao City",
      lgu_type: "City",
      province: "Davao Del Sur",
      decision: "joint_clinic",
      action: "SEF Help Clinic (90 days)",
      plain: "Run a 90-day SEF Help Clinic.",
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
      rank: 3,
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
      import("../features/triage/TriageQueueView"),
      import("../features/case-file/CaseFileView"),
      import("../features/planner/ClinicPlannerView"),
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
    vi.spyOn(api, "listCases").mockResolvedValue(EMPTY_CASES);
    vi.spyOn(api, "getCaseAudit").mockResolvedValue({ case_id: MOCK_CASE.case_id, append_only: true, events: [] });
    vi.spyOn(api, "getSensitivity").mockResolvedValue(MOCK_SENSITIVITY);
    vi.spyOn(api, "getPlanCurve").mockResolvedValue(MOCK_CURVE);
    vi.spyOn(api, "getClinicPlan").mockResolvedValue(MOCK_PLAN);
    vi.spyOn(api, "getValidation").mockResolvedValue(MOCK_VALIDATION);
    vi.spyOn(api, "getDecisionFlow").mockResolvedValue(MOCK_FLOW);
    vi.spyOn(api, "getRegionPlan").mockResolvedValue(MOCK_REGION_PLAN);
    // Default: map positions not built -> the Situation Map falls back to the 17-region map.
    vi.spyOn(api, "getGeoLgus").mockRejectedValue(new ApiError(503, "not built"));
    vi.spyOn(api, "getGeoProvinces").mockRejectedValue(new ApiError(503, "not built"));
  });

  it("Situation Map: renders map, shared rule setting, metric layers, region intelligence, queue to Case File, and cleans up on unmount", async () => {
    mockMapRemove.mockClear();
    mockFlyTo.mockClear();
    const { unmount } = render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: "Map controls" })).toBeInTheDocument();
    // One onboarding path: the old map tour and workflow panel are gone
    expect(screen.queryByLabelText("What SEF-Guard DSS Does")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Replay Guided 3D Tour/i })).not.toBeInTheDocument();
    expect(screen.getByText(/NAMRIA \/ PSA \/ UN OCHA/i)).toBeInTheDocument();
    expect(await screen.findByLabelText("Region colour legend")).toBeInTheDocument();
    expect(getExecutionSeverity(30, 50).hex).toBe(SEVERITY_5STEP_HEX[0]);
    expect(getExecutionSeverity(95, 50).hex).toBe(SEVERITY_5STEP_HEX[4]);
    expect(getSeverity5Step(41, [40, 44, 47, 50]).hex).toBe(SEVERITY_5STEP_HEX[1]);

    // Cutoff preset + slider recount via /api/diagnostics and re-triage the queue
    fireEvent.click(screen.getByRole("button", { name: /^Strict/i }));
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 75 }))
    );
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 75 }))
    );
    fireEvent.change(screen.getByLabelText("Spending cutoff"), { target: { value: "65" } });
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 65 }))
    );
    // The map's controls drive the single shared rule setting shown in the header
    expect(screen.getByRole("button", { name: /Rule settings: spending cutoff 65%, General Administration cutoff 95%/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Rule settings:/i }));
    fireEvent.click(screen.getByRole("button", { name: /Reset to 50% \/ 95%/i }));
    expect(screen.getByRole("button", { name: /Rule settings: spending cutoff 50%/i })).toBeInTheDocument();

    for (const layer of [/SEF Collections \(₱\)/i, /Grade 6 NAT \(MPS\)/i, /2024 FLEMMS \(%\)/i, /SHS NER \(%\)/i, /SEF Execution \(%\)/i]) {
      const btn = screen.getByRole("button", { name: layer });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
    }

    // Track filter replaces the old P1/P2/P3 filter
    fireEvent.change(screen.getByLabelText("Filter by Decision 1 action"), { target: { value: "joint_clinic" } });
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ decision: "joint_clinic" }))
    );

    fireEvent.change(screen.getByLabelText("Filter by region"), { target: { value: "BARMM" } });
    await waitFor(() => expect(screen.getByLabelText("Selected Region Intelligence")).toBeInTheDocument());
    expect(screen.getByText(/Suggested Action:/i)).toBeInTheDocument();
    expect(mockFlyTo).toHaveBeenCalled();
    expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ region: "BARMM" }));

    const queue = screen.getByLabelText("Triage Queue");
    await waitFor(() => expect(within(queue).getByText(/Hold clinic · urgent/i)).toBeInTheDocument());
    // Every LGU opens in one place: the Case File, with the full profile folded inside it
    expect(screen.queryByRole("button", { name: /Open profile for/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));
    expect(await screen.findByRole("region", { name: /Full LGU profile/i })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: /LGU Profile Details/i })).not.toBeInTheDocument();

    unmount();
    expect(mockMapRemove).toHaveBeenCalled();
  }, 40000);

  it("Evidence: renders National Summary, Fair Poverty Peers, and Regional Education sub-tabs", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Decide/i }));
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
    fireEvent.click(within(nav).getByRole("button", { name: /Decide/i }));
    fireEvent.click(await screen.findByRole("tab", { name: /Data & Downloads/i }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Data & Policy Library" })).toBeInTheDocument());
    expect(screen.getByLabelText("Live FastAPI Backend and Reproducible Integrity Console")).toBeInTheDocument();
    expect(screen.getByText(/Verified Dataset Catalog \(6 Categories\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download National Brief/i })).toBeInTheDocument();
    const csv = screen.getByRole("link", { name: /Download Case Register \(CSV\)/i });
    expect(csv.getAttribute("href")).toMatch(/\/api\/cases\/export\.csv$/);
    expect(screen.queryByText(/Session Brief/i)).not.toBeInTheDocument();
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
    fireEvent.click(within(nav).getByRole("button", { name: /Decide/i }));
    fireEvent.click(await screen.findByRole("tab", { name: /National Summary/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/Backend Data Unavailable/i)).toBeInTheDocument();
  });

  it("Triage Queue: track cards filter the queue, rows show track, chronic and peer gap, and open the Case File", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Priorities/i }));

    await waitFor(() => expect(screen.getByRole("heading", { name: /Decision 1: What does each LGU/ })).toBeInTheDocument());
    const tracks = screen.getByLabelText("Triage tracks");
    await waitFor(() => expect(within(tracks).getByText("300")).toBeInTheDocument());
    expect(within(tracks).getByText("115 urgent")).toBeInTheDocument();
    expect(screen.getByText(/96 chronic/i)).toBeInTheDocument();

    const holdCard = within(tracks).getByRole("button", { name: /Hold clinic/i });
    fireEvent.click(holdCard);
    expect(holdCard).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ track: "hold_clinic", sort_by: "peer_gap_php" }))
    );

    fireEvent.click(screen.getByLabelText("Chronic only"));
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ chronic_only: true }))
    );

    const table = screen.getByLabelText("Triage queue");
    await waitFor(() => expect(within(table).getByText("Bacolod-Kalawi")).toBeInTheDocument());
    expect(within(table).getByText("Chronic")).toBeInTheDocument();
    expect(within(table).getByText(/48\.7 pts below/i)).toBeInTheDocument();

    // Region filter shows the regional brief download
    // Other steps stay mounted (hidden) to keep their place: use the visible filter
    const visibleRegion = screen.getAllByLabelText("Filter by region").find((el) => !el.closest("[hidden]"))!;
    fireEvent.change(visibleRegion, { target: { value: "BARMM" } });
    await waitFor(() => expect(screen.getByRole("link", { name: /Regional brief \(PDF\)/i })).toBeInTheDocument());

    fireEvent.click(within(table).getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /Bacolod-Kalawi — Case File/i })).toBeInTheDocument()
    );
    expect(api.getLguTriage).toHaveBeenCalledWith(BK_ID, 50, 95);
  });

  it("Case File: shows verdict, counterfactual, options, opens a case, and lists it in the Cases tray", async () => {
    const createSpy = vi.spyOn(api, "createCase").mockResolvedValue(MOCK_CASE);
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));

    const path = await screen.findByLabelText("How we decided");
    expect(within(path).getByText(/Q3. Was the money just spent the next year/)).toBeInTheDocument();
    expect(within(path).getByText(/the track changes to Monitor/i)).toBeInTheDocument();

    const options = screen.getByLabelText("Options");
    const recommended = within(options).getByRole("radio", { name: /Joint LSB–SDO budget-execution clinic/i });
    expect(recommended).toBeChecked();
    expect(within(options).getByText("Recommended")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Action plan \(PDF\)/i })).toBeInTheDocument();
    expect(screen.getByText(/never findings of wrongdoing/i)).toBeInTheDocument();

    // The evidence-based recommendation pre-fills the form, so nothing has to be typed
    const rec = screen.getByLabelText("Recommended action");
    expect(within(rec).getByRole("heading", { name: "SEF Help Clinic (90 days)" })).toBeInTheDocument();
    expect(within(rec).getByText("Urgent")).toBeInTheDocument();
    expect(within(rec).getByText(/Below the cutoff in 3 of 3 years/)).toBeInTheDocument();
    expect(within(rec).getByText(/High confidence/)).toBeInTheDocument();
    const decision = screen.getByLabelText("Decision");
    expect(within(decision).getByLabelText(/Office responsible/i)).toHaveValue("DepEd SDO with DILG");
    expect(within(decision).getByLabelText(/Due date/i)).toHaveValue("2027-02-05");

    vi.spyOn(api, "listCases").mockResolvedValue({ ...EMPTY_CASES, total: 1, items: [MOCK_CASE] });
    vi.spyOn(api, "getLguTriage").mockResolvedValue({ ...MOCK_LGU_TRIAGE, cases: [MOCK_CASE] });
    fireEvent.click(within(rec).getByRole("button", { name: /Approve this decision and open the case/i }));

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          lgu_id: BK_ID,
          chosen_option: "joint_clinic",
          assigned_office: "DepEd SDO with DILG",
          due_date: "2027-02-05",
          actor_office: expect.any(String),
        })
      )
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Open cases (1 active)" })).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(MOCK_CASE.case_id)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: /Mark: Verifying records/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open cases \(1 active\)/i }));
    const tray = await screen.findByRole("dialog", { name: "Cases" });
    expect(within(tray).getByText("Bacolod-Kalawi")).toBeInTheDocument();
    expect(within(tray).getByRole("link", { name: /Case register \(CSV\)/i })).toBeInTheDocument();
  });

  it("Map queue opens the Case File and cross-view filters route into the Triage Queue", async () => {
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));
    await waitFor(() => expect(api.getLguTriage).toHaveBeenCalledWith(BK_ID, 50, 95));

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Decide/i }));
    fireEvent.click(await screen.findByRole("tab", { name: /Regional Education/i }, { timeout: 5000 }));
    await waitFor(() => expect(screen.getByRole("button", { name: /View Region LGUs for BARMM/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /View Region LGUs for BARMM/i }));
    await waitFor(() => expect(screen.getByRole("heading", { name: /Decision 1: What does each LGU/ })).toBeInTheDocument());
    await waitFor(() => expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ region: "BARMM" })));
    expect(screen.getByText(/Regional Education \(BARMM\)/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Back$/i }));
    await waitFor(() => expect(screen.getByRole("tab", { name: /Fair Poverty Peers/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("tab", { name: /Fair Poverty Peers/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Inspect LGUs in NCR District Context/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Inspect LGUs in NCR District Context/i }));
    await waitFor(() =>
      expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ peer_group: "NCR_CONTEXTUAL_CLUSTER_6" }))
    );
  }, 40000);

  it("Clinic Planner: capacity input drives the plan, shows who waits, exports, and shows the FY2023 to FY2024 rule check", async () => {
    const planSpy = vi.spyOn(api, "getClinicPlan").mockResolvedValue(MOCK_PLAN);
    vi.spyOn(api, "getValidation").mockResolvedValue(MOCK_VALIDATION);
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Options/i }));

    await waitFor(() => expect(screen.getByRole("heading", { name: /Decision 2: Who gets a clinic first/ })).toBeInTheDocument());
    await waitFor(() => expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ clinics: 40, rule: "peer_gap", chronic_first: false })));
    const summary = await screen.findByLabelText("Plan summary");
    expect(within(summary).getByText("40 / 300")).toBeInTheDocument();
    expect(within(summary).getByText(/37\.5% of/)).toBeInTheDocument();
    expect(within(screen.getByLabelText("Selected LGUs")).getByText(/chronic, urgent, PHP 38\.96M/)).toBeInTheDocument();
    expect(within(screen.getByLabelText("Next in line")).getByText(/Capacity reached/)).toBeInTheDocument();
    expect(screen.getByText(/127 LGUs need a filing check first/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Plan \(PDF\)/ }).getAttribute("href")).toMatch(/\/api\/dss\/plan\.pdf\?.*clinics=40/);

    fireEvent.click(screen.getByRole("button", { name: "80" }));
    await waitFor(() => expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ clinics: 80 })));
    fireEvent.change(screen.getByLabelText("Maximum clinics per region"), { target: { value: "3" } });
    await waitFor(() => expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ region_cap: 3 })));
    fireEvent.change(screen.getByLabelText("Rank LGUs by"), { target: { value: "net_unspent" } });
    await waitFor(() => expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ rule: "net_unspent" })));

    const validation = await screen.findByLabelText("Rule validation");
    await waitFor(() => expect(within(validation).getByText("4.21×")).toBeInTheDocument());
    expect(within(validation).getByText(/not a causal evaluation/i)).toBeInTheDocument();

    // Policy options: the same capacity ranked three ways, then one is chosen and carried into the memo
    const options = screen.getByLabelText("Policy options");
    expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ rule: "peer_gap_pct", chronic_first: false }));
    expect(planSpy).toHaveBeenCalledWith(expect.objectContaining({ rule: "peer_gap", chronic_first: true }));
    const recOpt = await within(options).findByLabelText("Recommended option");
    expect(within(recOpt).getByText(/scores highest/)).toBeInTheDocument();
    fireEvent.click(within(options).getByRole("button", { name: "Cover the most money" }));
    expect(within(options).getByRole("button", { name: "Cover the most money" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(await within(options).findByRole("button", { name: /Choose option Equity/i }));
    expect(within(options).getAllByText("Chosen").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /write the decision memo/i }));
    const memo = await screen.findByLabelText("Decision memo");
    expect(within(memo).getByText(/picked by B · Equity/i)).toBeInTheDocument();
    expect(within(memo).getByLabelText("Action plan")).toHaveTextContent(/227 need one/);
    expect(within(memo).getByRole("button", { name: /Print or save as PDF/i })).toBeInTheDocument();
    // The memo writes its own reasons from the evidence
    expect((within(memo).getByLabelText(/Why this option/i) as HTMLTextAreaElement).value).toMatch(/chose Equity over the recommended|scores highest/);

    fireEvent.click(within(screen.getByRole("navigation", { name: "Primary navigation" })).getByRole("button", { name: /Options/i }));
    fireEvent.click(within(await screen.findByLabelText("Selected LGUs")).getByRole("button", { name: /Open case file for Bacolod-Kalawi/i }));
    await waitFor(() => expect(api.getLguTriage).toHaveBeenCalledWith(BK_ID, 50, 95));
  });

  it("Guide: opens from the Guide button, Start leads into the tour, Skip closes it, and it can be reopened", async () => {
    render(<App />);
    // MVP: the app opens straight into the flow; the guide waits for the Guide button
    expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Start guided tour/i }));
    const guide = await screen.findByRole("dialog", { name: "Guided tour" });
    expect(within(guide).getByText(/Welcome · SEF-Guard/i)).toBeInTheDocument();
    expect(within(guide).getByText(/of school money went unspent/i)).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: /SEF-Guard Guided 3D Tour/i })).not.toBeInTheDocument();

    fireEvent.click(within(guide).getByRole("button", { name: /Start the tour/i }));
    expect(screen.getByRole("dialog", { name: "Guided tour" })).toHaveTextContent(/Three decisions, left to right/);

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Start guided tour/i }));
    const reopened = await screen.findByRole("dialog", { name: "Guided tour" });
    fireEvent.click(within(reopened).getByRole("button", { name: /Skip tour/i }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument());
  });

  it("Situation Map (terrain): one column per LGU, track legend filters, plan overlay, and the queue lights up columns", async () => {
    vi.spyOn(api, "getGeoLgus").mockResolvedValue(MOCK_GEO);
    vi.spyOn(api, "getGeoProvinces").mockResolvedValue(MOCK_PROVINCES);
    render(<App />);
    await waitFor(() => expect(screen.getByLabelText("3D terrain map with one column per LGU")).toBeInTheDocument());

    const legend = screen.getByLabelText("Interactive Map Color-Coding Legend");
    expect(within(legend).getByText(/2 of 2 LGUs placed/i)).toBeInTheDocument();
    const holdBtn = within(legend).getByRole("button", { name: /SEF Help Clinic/i });
    fireEvent.click(holdBtn);
    expect(holdBtn).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(api.getTriage).toHaveBeenCalledWith(expect.objectContaining({ decision: "joint_clinic" })));

    fireEvent.click(screen.getByRole("button", { name: /Show only the clinic plan/i }));
    await waitFor(() => expect(api.getClinicPlan).toHaveBeenCalledWith(expect.objectContaining({ clinics: 40 })));

    fireEvent.click(screen.getByRole("button", { name: /Satellite/i, pressed: false }));
    expect(screen.getByRole("button", { name: /Show dark terrain/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Switch to flat 2D map/i }));
    expect(screen.getByRole("button", { name: /Switch to 3D terrain/i })).toBeInTheDocument();

    // Switching to the region level restores the regional metric layers
    fireEvent.click(screen.getByRole("button", { name: "17 regions" }));
    expect(screen.getByRole("button", { name: /SEF Execution \(%\)/i })).toBeInTheDocument();
  }, 40000);

  it("Mission guide: walks all four steps with the keyboard, spotlights anchors, and writes nothing", async () => {
    const createSpy = vi.spyOn(api, "createCase");
    render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Start guided tour/i }));
    const guide = await screen.findByRole("dialog", { name: "Guided tour" });
    expect(within(guide).getByText(/Welcome · SEF-Guard/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("dialog", { name: "Guided tour" })).toHaveTextContent(/Three decisions, left to right/);

    // → through the map stops (including rule setting and region picker) into Step 2
    for (let i = 0; i < 5; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getByRole("heading", { name: /Decision 1: What does each LGU/ })).toBeInTheDocument());
    expect(screen.getByRole("dialog", { name: "Guided tour" })).toHaveTextContent(/Six actions, one rulebook/);

    for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getByRole("heading", { name: /Decision 2: Who gets a clinic first/ })).toBeInTheDocument());

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Guided tour" })).not.toBeInTheDocument());
    expect(createSpy).not.toHaveBeenCalled();
  }, 40000);

  it("Role views: the public sees a plain-language scorecard with sources; switching role opens the regional quadrant", async () => {
    window.localStorage.setItem("sef-guard-role", "public");
    render(<App />);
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

    fireEvent.click(screen.getByRole("button", { name: "Change role" }));
    const picker = await screen.findByRole("dialog", { name: "Choose your view" });
    fireEvent.click(within(picker).getByRole("button", { name: /DBM or DepEd Central Planning/i }));
    expect(await screen.findByLabelText("Regional quadrant")).toBeInTheDocument();
    expect(window.localStorage.getItem("sef-guard-role")).toBe("dbm");
  }, 40000);

  it("Region plan: picking a region opens Region plan in Decision 3 and Approve, Change, and Skip increment Reviewed X of Y", async () => {
    render(<App />);
    const regionSelect = await screen.findByLabelText(/Region to work on/i);
    await waitFor(() => expect(within(regionSelect).getByRole("option", { name: "Region XI" })).toBeInTheDocument());
    fireEvent.change(regionSelect, { target: { value: "Region XI" } });

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Decide/i }));

    const plan = await screen.findByLabelText("Region plan");
    expect(within(plan).getByText(/Region XI: what to do with each of its 3 LGUs/i)).toBeInTheDocument();
    expect(within(plan).getByText(/Reviewed 0 of 3 LGUs that need a person/i)).toBeInTheDocument();

    // Approve Davao City (must_review) -> 1 of 3
    fireEvent.click(within(plan).getByRole("button", { name: /Approve SEF Help Clinic \(90 days\) for Davao City/i }));
    expect(within(plan).getByText(/Reviewed 1 of 3 LGUs that need a person/i)).toBeInTheDocument();

    // Change San Isidro (must_review) -> 2 of 3
    fireEvent.change(within(plan).getByLabelText(/Change the action for San Isidro/i), { target: { value: "joint_clinic" } });
    expect(within(plan).getByText(/Reviewed 2 of 3 LGUs that need a person/i)).toBeInTheDocument();

    // Switch to Report fixes tab and Skip Davao Del Sur (quick_review) -> 3 of 3
    fireEvent.click(within(plan).getByRole("tab", { name: /Report fixes \(1\)/i }));
    fireEvent.click(within(plan).getByRole("button", { name: /Skip Davao Del Sur/i }));
    expect(within(plan).getByText(/Reviewed 3 of 3 LGUs that need a person/i)).toBeInTheDocument();
  });
});
