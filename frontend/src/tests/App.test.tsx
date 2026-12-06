/** Isolated Vitest + React Testing Library suite for all 5 SEF-Guard views.
 * Uses strictly isolated mock fixtures to test UI contracts without modifying backend artifacts.
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { api } from "../lib/api";
import { buildDssDecision } from "../lib/dssDecision";
import { buildDssTrajectory } from "../lib/dssTrajectory";
import { buildVisualDssReportHtml } from "../lib/reportExport";
import { getExecutionSeverity, getSeverity5Step, SEVERITY_5STEP_HEX } from "../lib/severityScale";
import type { PovertyPeersResponse } from "../types/api";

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

describe("SEF-Guard Four-Step Workspace", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(api, "getHealth").mockResolvedValue(MOCK_HEALTH);
    vi.spyOn(api, "getOverview").mockResolvedValue(MOCK_OVERVIEW);
    vi.spyOn(api, "getRegionalContext").mockResolvedValue(MOCK_REGIONAL);
    vi.spyOn(api, "getLgus").mockResolvedValue(MOCK_LGUS);
    vi.spyOn(api, "getLguDetail").mockResolvedValue(MOCK_LGU_DETAIL);
    vi.spyOn(api, "getPovertyPeers").mockResolvedValue(MOCK_PEERS);
    vi.spyOn(api, "getDiagnostics").mockResolvedValue(MOCK_DIAGNOSTICS);
    vi.spyOn(api, "getLguDss").mockRejectedValue(new Error("DSS endpoint not mocked"));
    vi.spyOn(api, "getRegionDss").mockRejectedValue(new Error("DSS endpoint not mocked"));
  });

  it("3D Priority Map: renders map, workflow guide, live cutoff presets, metric layers, region intelligence, and cleans up on unmount", async () => {
    mockMapRemove.mockClear();
    mockFlyTo.mockClear();
    const { unmount } = render(<App />);
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Skip tour/i }));
    expect(screen.getByRole("heading", { name: "Map controls" })).toBeInTheDocument();
    expect(screen.getByLabelText("What SEF-Guard DSS Does")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Hide DSS workflow guide/i }));
    expect(screen.getByRole("button", { name: /Show DSS workflow guide/i })).toBeInTheDocument();
    expect(screen.getByText(/NAMRIA \/ PSA \/ UN OCHA/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Interactive Map Color-Coding Legend")).toBeInTheDocument();
    expect(getExecutionSeverity(30, 50).hex).toBe(SEVERITY_5STEP_HEX[0]);
    expect(getExecutionSeverity(95, 50).hex).toBe(SEVERITY_5STEP_HEX[4]);
    expect(getSeverity5Step(41, [40, 44, 47, 50]).hex).toBe(SEVERITY_5STEP_HEX[1]);

    // One-click cutoff preset + live slider recount all LGUs via /api/diagnostics
    fireEvent.click(screen.getByRole("button", { name: /^Strict/i }));
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 75 }))
    );
    fireEvent.change(screen.getByLabelText("Spending cutoff"), { target: { value: "65" } });
    await waitFor(() =>
      expect(api.getDiagnostics).toHaveBeenCalledWith(expect.objectContaining({ exec_threshold_pct: 65 }))
    );

    // All 5 verified metric layers are switchable
    for (const layer of [/SEF Collections \(₱\)/i, /Grade 6 NAT \(MPS\)/i, /2024 FLEMMS \(%\)/i, /SHS NER \(%\)/i, /SEF Execution \(%\)/i]) {
      const btn = screen.getByRole("button", { name: layer });
      fireEvent.click(btn);
      expect(btn).toHaveAttribute("aria-pressed", "true");
    }

    // Selecting BARMM flies the camera, opens the Regional Intelligence panel, and filters LGUs
    fireEvent.change(screen.getByLabelText("Filter by region"), { target: { value: "BARMM" } });
    await waitFor(() => expect(screen.getByLabelText("Selected Region Intelligence")).toBeInTheDocument());
    expect(screen.getByText(/Suggested Action:/i)).toBeInTheDocument();
    expect(mockFlyTo).toHaveBeenCalled();
    expect(api.getLgus).toHaveBeenCalledWith(expect.objectContaining({ region: "BARMM" }));

    // Open LGU dossier directly from the Priority Queue
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: /LGU Profile Details/i })).toBeInTheDocument());
    expect(screen.getByLabelText("Peer Comparison Visual Bar")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Print Brief/i })).toBeInTheDocument();

    unmount();
    expect(mockMapRemove).toHaveBeenCalled();
  }, 15000);

  it("Proof & Sources: renders National Summary, Fair Poverty Peers, and Regional Education sub-tabs", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Proof & Sources/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "National Intelligence Overview" })).toBeInTheDocument()
    );
    expect(screen.getByText("Aggregate Cash Execution Ratio")).toBeInTheDocument();
    expect(screen.getAllByText(/25\.87%/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/413 LGUs < 50%/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/745 of 1,593 LGUs/i)).toBeInTheDocument();
    expect(screen.getByText(/National-Level Contextual Reference Only/i)).toBeInTheDocument();
    expect(screen.getByText("91%")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Policy Simulator/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Fair Poverty Peers/i }));
    await waitFor(() => expect(screen.getAllByText(/Empty in 2023/i).length).toBeGreaterThanOrEqual(1));
    expect(screen.getByText(/NCR Separate Context/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Regional Education/i }));
    await waitFor(() => expect(screen.getByText(/2024 FLEMMS uses a revised methodology/i)).toBeInTheDocument());
    expect(screen.getByText(/Regional education and learning indicators are contextual regional measures/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Standardized Workflow Navigation")).toBeInTheDocument();

    // Brand mark returns cleanly to the 3D Priority Map
    fireEvent.click(screen.getByRole("button", { name: /SEF-Guard Home/i }));
    await waitFor(() => expect(screen.getByTestId("philippines-3d-map")).toBeInTheDocument());
  });

  it("Data & Downloads: renders integrity console, dataset catalog, verified policy links, and brief generators", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Proof & Sources/i }));
    fireEvent.click(screen.getByRole("tab", { name: /Data & Downloads/i }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Data & Policy Library" })).toBeInTheDocument());
    expect(screen.getByLabelText("Live FastAPI Backend and Reproducible Integrity Console")).toBeInTheDocument();
    expect(screen.getByText(/GET \/api\/diagnostics/i)).toBeInTheDocument();
    expect(screen.getByText(/Verified Dataset Catalog \(6 Categories\)/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download National Brief/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Select region for Regional Brief")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download Session Brief/i })).toBeInTheDocument();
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
    fireEvent.click(within(nav).getByRole("button", { name: /Proof & Sources/i }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByText(/Backend Data Unavailable/i)).toBeInTheDocument();
  });

  it("3-Tab LGU Decision Brief & Session Review Tray: opens dossier from Priority Queue, copies brief, shows Reviewed badge, and manages Session Tray", async () => {
    render(<App />);
    // Skip tour so Priority Queue is visible
    fireEvent.click(screen.getByRole("button", { name: /Skip Tour/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i })).toBeInTheDocument()
    );

    // Open shared 3-tab drawer via accessible Dossier button
    fireEvent.click(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: /LGU Profile Details/i })).toBeInTheDocument());
    expect(api.getLguDetail).toHaveBeenCalledWith("lanao del sur::bacolod kalawi::municipality");

    // Tab 1: Decision & Action (streamlined read-only dossier handing off to DSS Decision Engine)
    expect(screen.getByRole("tab", { name: /1\. Decision & Action/i })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("DSS Decision Engine Handoff")).toBeInTheDocument();
    expect(screen.queryByText(/Human Verification Checklist/i)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Continue in DSS Decision Engine/i })).toBeInTheDocument();
    expect(screen.getByText(/60–90-day cycle/i)).toBeInTheDocument();

    // Copy brief saves to session tray cleanly
    const dialog = screen.getByRole("dialog", { name: /LGU Profile Details/i });
    fireEvent.click(within(dialog).getByRole("button", { name: /Copy Decision Brief/i }));
    await waitFor(() => expect(screen.getByText(/Decision Brief Copied/i)).toBeInTheDocument());

    // Tab 2: Spending & History (FY2025 Prelim visible)
    fireEvent.click(screen.getByRole("tab", { name: /2\. Spending & History/i }));
    await waitFor(() => expect(screen.getByText(/2025 \(Prelim\)/i)).toBeInTheDocument());

    // Tab 3: Peers & Formulas
    fireEvent.click(screen.getByRole("tab", { name: /3\. Peers & Formulas/i }));
    await waitFor(() => expect(screen.getByText(/Methodology & Exact Formulas/i)).toBeInTheDocument());

    // Escape dismissal returns to Priority Queue with topbar Reviewed count
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByText("Reviewed: 1 LGU")).toBeInTheDocument();

    // Open Session Review Tray, copy combined brief, then remove review
    fireEvent.click(screen.getByRole("button", { name: /Open Session Review Tray/i }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: /Session Review Tray/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Copy Combined Human Review Brief/i }));
    await waitFor(() => expect(screen.getByText(/Combined Brief Copied/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Remove Davao City from session reviews/i }));
    await waitFor(() => expect(screen.getByText("Reviewed: 0 LGUs")).toBeInTheDocument());
  });

  it("Cross-View Workflows: Regional Education & Poverty Peers filter LGU Directory and jump back cleanly", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /Proof & Sources/i }));

    // Regional Education -> BARMM -> View Region LGUs -> LGU Directory filtered by BARMM
    fireEvent.click(screen.getByRole("tab", { name: /Regional Education/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: /View Region LGUs for BARMM/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /View Region LGUs for BARMM/i }));
    await waitFor(() =>
      expect(api.getLgus).toHaveBeenCalledWith(expect.objectContaining({ region: "BARMM" }))
    );

    // Back button returns to National & Policy Lab -> Poverty Peers -> NCR District Context -> LGU Directory
    fireEvent.click(screen.getByRole("button", { name: /^Back$/i }));
    await waitFor(() => expect(screen.getByRole("tab", { name: /Fair Poverty Peers/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("tab", { name: /Fair Poverty Peers/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Inspect LGUs in NCR District Context/i })).toBeInTheDocument()
    );
    expect(screen.queryByRole("button", { name: /Inspect LGUs in Cluster 1/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Inspect LGUs in NCR District Context/i }));
    await waitFor(() =>
      expect(api.getLgus).toHaveBeenCalledWith(
        expect.objectContaining({ peer_group: "NCR_CONTEXTUAL_CLUSTER_6" })
      )
    );

    // Open LGU drawer from Directory, switch to Tab 3, and jump to Poverty Peers
    fireEvent.click(screen.getByRole("button", { name: /Inspect Bacolod-Kalawi profile/i }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: /LGU Profile Details/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("tab", { name: /3\. Peers & Formulas/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: /Compare Cluster 6 Peers/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Compare Cluster 6 Peers/i }));
    await waitFor(() => expect(screen.getByText(/All Six Official PSA Poverty Clusters/i)).toBeInTheDocument());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("DSS Decision Engine: runs 4-stage visual analysis, shows clickable official evidence URLs, records human decision, and offers Visual Executive Report download", async () => {
    render(<App />);
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    fireEvent.click(within(nav).getByRole("button", { name: /LGU Action Plan/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /LGU Action Plan \(DSS\)/i })).toBeInTheDocument()
    );
    await waitFor(() =>
      expect(screen.getByText(/Seven Separate Auditable Flags & Transparent Formulas/i)).toBeInTheDocument()
    );
    expect(screen.getByLabelText("DSS Verdict")).toBeInTheDocument();
    expect(screen.getByText(/Priority Tier: P1/i)).toBeInTheDocument();
    expect(screen.getByText(/P1 because execution 42\.50% < 50% AND net unspent/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Specific Action Plan/i })).toBeInTheDocument();
    expect(screen.getByLabelText("Risk Color Legend")).toBeInTheDocument();
    expect(screen.getAllByText(/Risk: (High|Watch|Clear|No data)/i)).toHaveLength(7);
    const reportDecision = buildDssDecision(
      MOCK_LGU_DETAIL.lgu,
      MOCK_REGIONAL.regions[0],
      MOCK_REGIONAL.regions,
      50,
      95
    );
    const reportTrajectory = buildDssTrajectory(MOCK_LGU_DETAIL.lgu.history_2018_2025, 10);
    const reportHtml = buildVisualDssReportHtml({
      detail: MOCK_LGU_DETAIL,
      regionalItem: MOCK_REGIONAL.regions[0],
      nationalExecPct: 70.18,
      execThreshold: 50,
      gaThreshold: 95,
      decision: reportDecision,
      trajectory: reportTrajectory,
      reviewOutcome: "Pending",
      disposition: "Verify source records",
      checkedItems: [],
      note: "",
    });
    expect(reportHtml).toContain("Illustrative Trajectory Scenarios — Not a Forecast");
    expect(reportHtml).toContain("Illustrative +10 pp/year");
    expect(reportHtml).toContain("Evidence first: request and reconcile");
    const firstExplanation = screen.getAllByText("What this means · how to verify", { exact: true })[0];
    fireEvent.click(firstExplanation);
    expect(screen.getByText(/Cash execution is reported SEF expenditure divided by reported SEF collections/i)).toBeInTheDocument();
    expect(screen.getByText("Illustrative Execution Trajectories (Scenario Explorer)")).toBeInTheDocument();
    expect(screen.getByText(/Illustrative only — not a forecast/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Illustrative annual improvement assumption"), {
      target: { value: "10" },
    });
    expect(screen.getByText("Selected scenario: +10 pp/year")).toBeInTheDocument();

    // Clickable live-verified official evidence URLs are rendered
    const evidenceSection = screen.getByLabelText("Stage 3: Supporting Evidence and Official Verification URLs");
    expect(within(evidenceSection).getByText("https://www.dilg.gov.ph/")).toBeInTheDocument();
    expect(within(evidenceSection).getByText("https://blgf.gov.ph/")).toBeInTheDocument();
    expect(
      within(evidenceSection).getByText("https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html")
    ).toBeInTheDocument();

    // Capture a human review decision and verify topbar Reviewed badge increments
    fireEvent.click(screen.getByRole("button", { name: /^Review Required$/i }));
    await waitFor(() => expect(screen.getByText(/Reviewed: 1 LGU/i)).toBeInTheDocument());

    // Export actions are centralized in the DSS header menu.
    fireEvent.click(screen.getByRole("button", { name: "Export DSS analysis" }));
    expect(screen.getByRole("button", { name: /Download visual report/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Print this DSS page/i })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Download Visual Executive Decision Report/i })
    ).not.toBeInTheDocument();
  });

  it("Priority Queue Open Action Plan opens the selected LGU in the LGU Action Plan", async () => {
    render(<App />);
    const lguId = "lanao del sur::bacolod kalawi::municipality";
    const lguDetail = {
      ...MOCK_LGU_DETAIL,
      lgu: { ...MOCK_LGU_DETAIL.lgu, lgu_id: lguId, lgu_name: "Bacolod-Kalawi" },
    };
    vi.spyOn(api, "getLguDetail").mockResolvedValue(lguDetail);

    fireEvent.click(screen.getByRole("button", { name: /Skip tour/i }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open Action Plan for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open Action Plan for Bacolod-Kalawi/i }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /LGU Action Plan \(DSS\)/i })).toBeInTheDocument()
    );
    await waitFor(() => expect(screen.getByLabelText("Select LGU to Analyze")).toHaveValue(lguId));
    expect(screen.getByLabelText("DSS Verdict")).toBeInTheDocument();
  });

  it("LGU dossier Open Full DSS Analysis navigates to the selected LGU", async () => {
    const lguId = "lanao del sur::bacolod kalawi::municipality";
    const lguDetail = {
      ...MOCK_LGU_DETAIL,
      lgu: { ...MOCK_LGU_DETAIL.lgu, lgu_id: lguId, lgu_name: "Bacolod-Kalawi" },
    };
    vi.spyOn(api, "getLguDetail").mockResolvedValue(lguDetail);
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Skip tour/i }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i })).toBeInTheDocument()
    );
    fireEvent.click(screen.getByRole("button", { name: /Open Decision Brief for Bacolod-Kalawi/i }));
    await waitFor(() => expect(screen.getByRole("dialog", { name: /LGU Profile Details/i })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: /Open Full DSS Analysis/i }));

    await waitFor(() =>
      expect(screen.getByRole("heading", { name: /LGU Action Plan \(DSS\)/i })).toBeInTheDocument()
    );
    await waitFor(() => expect(screen.getByLabelText("Select LGU to Analyze")).toHaveValue(lguId));
  });

  it("Guided 3D Tour: launches on entry, spotlights each panel across 5 steps, closes cleanly, and replays", async () => {
    mockFlyTo.mockClear();
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /SEF-Guard Guided 3D Tour/i })).toBeInTheDocument()
    );
    const leftPanel = screen.getByLabelText("Analysis Criteria and Filter HUD");
    const rightPanel = screen.getByLabelText("Priority Flag Queue");

    // Step 1: welcome, both panels hidden
    expect(screen.getByText(/of school money went unspent/i)).toBeInTheDocument();
    expect(leftPanel.className).toContain("opacity-0");
    expect(rightPanel.className).toContain("opacity-0");

    // Step 2: 3D map explainer, panels still hidden
    fireEvent.click(screen.getByRole("button", { name: /Start the tour/i }));
    expect(screen.getByText(/Tall = more money/i)).toBeInTheDocument();
    expect(leftPanel.className).toContain("opacity-0");
    expect(rightPanel.className).toContain("opacity-0");

    // Step 3: only the left panel is spotlighted
    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));
    expect(screen.getByText(/Pick a layer\. Set your cutoff\./i)).toBeInTheDocument();
    expect(leftPanel.className).toContain("opacity-100");
    expect(rightPanel.className).toContain("opacity-0");

    // Step 4: only the right panel is spotlighted
    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));
    expect(screen.getByText(/Biggest unspent balances, first\./i)).toBeInTheDocument();
    expect(leftPanel.className).toContain("opacity-0");
    expect(rightPanel.className).toContain("opacity-100");

    // Step 5: final output preview, panels hidden again
    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));
    expect(screen.getByText(/Get a clear verdict and a PDF\./i)).toBeInTheDocument();
    expect(leftPanel.className).toContain("opacity-0");
    expect(rightPanel.className).toContain("opacity-0");
    expect(mockFlyTo).toHaveBeenCalled();

    // Closing the tour reveals both panels; the tour can be replayed
    fireEvent.click(screen.getByRole("button", { name: /Launch 3D map/i }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /SEF-Guard Guided 3D Tour/i })).not.toBeInTheDocument()
    );
    expect(leftPanel.className).toContain("opacity-100");
    expect(rightPanel.className).toContain("opacity-100");
    fireEvent.click(screen.getByRole("button", { name: /Replay Guided 3D Tour/i }));
    await waitFor(() =>
      expect(screen.getByRole("dialog", { name: /SEF-Guard Guided 3D Tour/i })).toBeInTheDocument()
    );
  });

});
