/** Isolated Vitest + React Testing Library suite for all 5 SEF-Guard views.
 * Uses strictly isolated mock fixtures to test UI contracts without modifying backend artifacts.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { api } from "../lib/api";
import type { PovertyPeersResponse } from "../types/api";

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
    direct_school_share_of_total_exp_pct: 25.88,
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
  parameters: { exec_threshold_pct: 50, ga_threshold_pct: 95, include_exploratory_score: false, weights: { utilization: 0.4, direct_school: 0.35, admin_efficiency: 0.25 } },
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
  sample_flagged_lgus: [],
  human_review_guidance: ["Thresholds are exploratory policy simulation parameters."],
  warnings: { human_oversight: "All diagnostic outputs require human review." },
};

describe("SEF-Guard Five-View Application", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "getHealth").mockResolvedValue(MOCK_HEALTH);
    vi.spyOn(api, "getOverview").mockResolvedValue(MOCK_OVERVIEW);
    vi.spyOn(api, "getRegionalContext").mockResolvedValue(MOCK_REGIONAL);
    vi.spyOn(api, "getLgus").mockResolvedValue(MOCK_LGUS);
    vi.spyOn(api, "getPovertyPeers").mockResolvedValue(MOCK_PEERS);
    vi.spyOn(api, "getDiagnostics").mockResolvedValue(MOCK_DIAGNOSTICS);
  });

  it("renders Overview with separate aggregate/median KPIs and separate World Bank national context", async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText("SEF Accountability Overview")).toBeInTheDocument());
    expect(screen.getByText("Aggregate Cash Execution Ratio")).toBeInTheDocument();
    expect(screen.getByText("Median LGU Cash Execution Ratio")).toBeInTheDocument();
    expect(screen.getByText(/National-Level Contextual Reference Only/i)).toBeInTheDocument();
    expect(screen.getByText("91%")).toBeInTheDocument();
  });

  it("shows clear backend connection error state without mock fallback when overview fails", async () => {
    vi.spyOn(api, "getOverview").mockRejectedValue(new Error("Unable to connect to SEF-Guard backend"));
    render(<App />);
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/Backend Data Unavailable/i)).toBeInTheDocument();
  });

  it("navigates to LGU Explorer, Poverty Peers, Regional Context, and Diagnostics with required warnings", async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText("SEF Accountability Overview")).toBeInTheDocument());

    // View 2: LGU Explorer
    fireEvent.click(screen.getByRole("button", { name: /SEF Execution Explorer/i }));
    await waitFor(() => expect(screen.getByText("Bacolod-Kalawi")).toBeInTheDocument());

    // View 3: Poverty Peers
    fireEvent.click(screen.getByRole("button", { name: /Poverty Peer Benchmarking/i }));
    await waitFor(() => expect(screen.getByText(/Empty in 2023/i)).toBeInTheDocument());
    expect(screen.getByText(/NCR Separate Context/i)).toBeInTheDocument();
    expect(screen.getByText(/Provincial poverty context — not municipality-specific/i)).toBeInTheDocument();

    // View 4: Regional Context
    fireEvent.click(screen.getByRole("button", { name: /Education Need & Regional/i }));
    await waitFor(() => expect(screen.getByText(/2024 FLEMMS uses a revised methodology/i)).toBeInTheDocument());
    expect(screen.getByText(/Regional education and learning indicators are contextual regional measures/i)).toBeInTheDocument();

    // View 5: Policy Simulator & Diagnostics (exploratory score off by default)
    fireEvent.click(screen.getByRole("button", { name: /Policy Simulator & Diagnostics/i }));
    await waitFor(() => expect(screen.getByText(/Opt-In: Preview Exploratory SEF-Score/i)).toBeInTheDocument());
    const checkbox = screen.getByRole("checkbox") as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(api.getDiagnostics).toHaveBeenCalledWith(
      expect.objectContaining({ include_exploratory_score: false })
    );
  });
});
