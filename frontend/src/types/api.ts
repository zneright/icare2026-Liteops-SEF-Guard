/** Exact TypeScript interfaces matching verified Phase 4 FastAPI response contracts. */

export interface ProvenanceMeta {
  source_datasets: string[];
  source_authority?: string | null;
  reference_period: string;
  geographic_grain: string;
  units?: string | null;
}

export interface HealthResponse {
  status: string;
  version: string;
  artifacts_loaded: boolean;
  artifact_count: number;
  analytical_artifact_hashes: Record<string, string>;
  world_bank_disclosure_status: string;
}

export interface YearlySefPoint {
  fiscal_year: number;
  is_preliminary: boolean;
  reporting_lgus: number;
  reported_sef_collections_php: number;
  reported_sef_expenditures_php: number;
  net_unspent_sef_proxy_php: number;
  gross_positive_unspent_proxy_php: number;
  aggregate_cash_execution_ratio_pct: number | null;
  median_lgu_cash_execution_ratio_pct: number | null;
}

export interface WorldBankNationalContext {
  source_id: string;
  source_organization: string;
  title: string;
  document_id: string;
  official_url: string;
  geographic_grain: string;
  national_context_only: boolean;
  joined_to_lgu_records: boolean;
  disclosure_status: string;
  indicators: {
    learning_poverty_pct: { all: number; boys: number; girls: number; reference_period: string; benchmarks: string };
    learning_deprivation_pct: { all_table1: number; all_narrative: number; boys: number; girls: number; reference_period: string; benchmarks: string };
    schooling_deprivation_pct: { all: number; boys: number; girls: number; reference_period: string; benchmarks: string };
    human_capital_index: { all: number; boys: number; girls: number; reference_period: string };
    learning_adjusted_years_of_schooling: { all: number; boys: number; girls: number; reference_period: string };
    primary_expenditure_per_child_ppp_usd: { all: number; unit: string; reference_period: string; benchmarks: string };
  };
  limitations: string[];
}

export interface OverviewResponse {
  provenance: ProvenanceMeta;
  fy2023_summary: {
    fiscal_year: number;
    reporting_lgus: number;
    valid_execution_ratio_lgus: number;
    reported_sef_collections_php: number;
    reported_sef_expenditures_php: number;
    aggregate_cash_execution_ratio_pct: number;
    median_lgu_cash_execution_ratio_pct: number | null;
    net_unspent_sef_proxy_php: number;
    gross_positive_unspent_proxy_php: number;
    lgus_below_50pct_execution: number;
    lgus_below_70pct_execution: number;
    lgus_above_100pct_execution: number;
    lgus_zero_execution_with_collections: number;
    lgus_zero_collections: number;
    lgus_negative_component_excluded: number;
    general_administration_total_php: number;
    general_administration_share_of_total_exp_pct: number;
    lgus_general_admin_ge_95pct: number;
    positive_expenditure_lgus: number;
    direct_school_spending_total_php: number;
    direct_school_share_of_total_exp_pct: number;
  };
  yearly_series_2018_2025: YearlySefPoint[];
  warnings: Record<string, string>;
  world_bank_national_context: WorldBankNationalContext;
}

export interface LGUSummaryItem {
  lgu_id: string;
  fiscal_year: number;
  region: string;
  province: string;
  lgu_name: string;
  lgu_type: string;
  reported_sef_collections_php: number | null;
  reported_sef_expenditures_php: number | null;
  net_unspent_sef_proxy_php: number | null;
  current_year_cash_execution_ratio_pct: number | null;
  direct_school_spending_share_pct: number | null;
  general_administration_share_pct: number | null;
  general_administration_concentration_flag: boolean;
  zero_execution_flag: boolean;
  insufficient_data_flag: boolean;
  diagnostic_status: string;
  peer_group_id: string;
  cv_2023_reliability_bracket: string | null;
}

export interface LGUListResponse {
  provenance: ProvenanceMeta;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  warnings: Record<string, string>;
  items: LGUSummaryItem[];
}

export interface LGUHistoryPoint {
  fiscal_year: number;
  is_preliminary: boolean;
  rpt_sef_php: number | null;
  total_sef_exp_php: number | null;
  net_unspent_proxy_php: number | null;
  cash_execution_ratio_pct: number | null;
  gen_admin_share_pct: number | null;
}

export interface LGUDetailResponse {
  provenance: ProvenanceMeta;
  lgu: {
    lgu_id: string;
    fiscal_year: number;
    region: string;
    region_raw: string;
    province: string;
    lgu_name: string;
    lgu_type: string;
    reported_sef_collections_php: number | null;
    reported_sef_expenditures_php: number | null;
    net_unspent_sef_proxy_php: number | null;
    current_year_cash_execution_ratio_pct: number | null;
    exceeds_100pct_carryover_note: boolean;
    direct_school_spending_php: number | null;
    direct_school_spending_share_pct: number | null;
    general_administration_php: number | null;
    general_administration_share_pct: number | null;
    general_administration_concentration_flag: boolean;
    zero_execution_flag: boolean;
    has_negative_component_flag: boolean;
    insufficient_data_flag: boolean;
    diagnostic_status: string;
    sre_total_current_operating_income_php: number | null;
    sre_unit_normalization_rule: string | null;
    poverty_peer_context: {
      peer_group_id: string;
      cluster_number: number | null;
      cluster_label: string | null;
      is_ncr_contextual: boolean;
      provincial_fam_pov_pct_2023: number | null;
      cv_2023_reliability_bracket: string | null;
      peer_median_execution_pct: number | null;
      peer_iqr_execution_pp: number | null;
      peer_count: number | null;
      warning: string;
    };
    expenditure_components_php: Record<string, number | null>;
    history_2018_2025: LGUHistoryPoint[];
  };
  three_pillar_diagnostic: {
    pillar_1_cash_execution: {
      current_year_cash_execution_ratio_pct: number | null;
      net_unspent_sef_proxy_php: number | null;
      zero_execution_flag: boolean;
      exceeds_100pct_carryover_note: boolean;
      peer_median_execution_pct: number | null;
      peer_iqr_execution_pp: number | null;
    };
    pillar_2_reporting_disaggregation: {
      general_administration_share_pct: number | null;
      general_administration_concentration_flag: boolean;
      direct_school_spending_share_pct: number | null;
      reporting_note: string;
    };
    pillar_3_fiscal_scale_context: {
      sre_total_current_operating_income_php: number | null;
      sre_unit_normalization_rule: string | null;
      poverty_peer_context: Record<string, unknown>;
    };
  };
  calculation_explanation: Record<string, string>;
  warnings: Record<string, string>;
}

export interface PeerMetricStats {
  n: number;
  sufficient_sample: boolean;
  median: number | null;
  p25: number | null;
  p75: number | null;
  iqr: number | null;
  mean: number | null;
  note: string | null;
}

export interface PeerGroupItem {
  group_id: string;
  cluster_number: number;
  label: string;
  is_ncr_contextual: boolean;
  observed_provinces_2023: number;
  status: string;
  lgu_count: number;
  total_rpt_sef_php: number;
  total_sef_exp_php: number;
  cash_execution_ratio_pct: PeerMetricStats;
  by_lgu_type: Record<string, PeerMetricStats>;
  cv_2023_reliability_distribution: Record<string, number>;
  active_metric: PeerMetricStats;
}

export interface PovertyPeersResponse {
  provenance: ProvenanceMeta;
  warnings: Record<string, string>;
  lgu_type_filter: string;
  peer_groups: PeerGroupItem[];
}

export interface RegionalItem {
  region: string;
  geographic_grain: string;
  sef_fy2023: {
    fiscal_year: number;
    reporting_lgus: number;
    reported_sef_collections_php: number | null;
    reported_sef_expenditures_php: number | null;
    net_unspent_sef_proxy_php: number | null;
    aggregate_cash_execution_ratio_pct: number | null;
    median_lgu_cash_execution_ratio_pct: number | null;
    lgus_below_50pct: number;
  };
  basic_education: {
    enrolment_reference_period: string;
    schools_reference_period: string;
    ner_elem_total_pct: number | null;
    ner_jhs_total_pct: number | null;
    ner_shs_total_pct: number | null;
    csr_elem_total_pct: number | null;
    csr_jhs_total_pct: number | null;
    schools_elem_public_sy2023_24: number | null;
    teachers_public_elem_sy2022_23: number | null;
  };
  learning_and_literacy: {
    nat_g6_reference_period: string;
    nat_g10_g12_reference_period: string;
    flemms_reference_period: string;
    nat_g6_overall_mps: number | null;
    nat_g6_math_mps: number | null;
    nat_g6_english_mps: number | null;
    nat_g10_overall_mps: number | null;
    nat_g12_overall_mps: number | null;
    basic_lit_2024_pct: number | null;
    func_lit_2024_pct: number | null;
    func_lit_2024_male_pct: number | null;
    func_lit_2024_female_pct: number | null;
  };
}

export interface RegionalContextResponse {
  provenance: ProvenanceMeta;
  warnings: Record<string, string>;
  region_count: number;
  regions: RegionalItem[];
}

export interface DiagnosticsSimulationResponse {
  provenance: ProvenanceMeta;
  parameters: {
    exec_threshold_pct: number;
    ga_threshold_pct: number;
    include_exploratory_score: boolean;
    weights: { utilization: number; direct_school: number; admin_efficiency: number };
  };
  is_exploratory_simulation: boolean;
  summary_counts: {
    total_lgus: number;
    below_exec_threshold: number;
    zero_execution: number;
    ga_concentration_flagged: number;
    insufficient_data: number;
    within_selected_reference_range: number;
  };
  by_peer_group: Array<{
    peer_group_id: string;
    lgu_count: number;
    below_exec_threshold: number;
    zero_execution: number;
    ga_concentration_flagged: number;
    insufficient_data: number;
  }>;
  sample_flagged_lgus: Array<{
    lgu_id: string;
    lgu_name: string;
    province: string;
    region: string;
    lgu_type: string;
    peer_group_id: string;
    current_year_cash_execution_ratio_pct: number | null;
    direct_school_spending_share_pct: number | null;
    general_administration_share_pct: number | null;
    triggers: string[];
    suggested_human_review: string;
    exploratory_sef_score?: number | null;
    exploratory_score_warning?: string;
  }>;
  human_review_guidance: string[];
  warnings: Record<string, string>;
}

export interface DssRecommendationItem {
  priority: string;
  title: string;
  lead_agency: string;
  legal_basis: string;
  action_step: string;
  verification_doc: string;
}

export interface DssPeerMentorItem {
  lgu_id: string;
  lgu_name: string;
  lgu_type: string;
  province: string;
  region: string;
  peer_group_id: string;
  execution_ratio_pct: number | null;
  direct_school_share_pct: number | null;
  general_admin_share_pct: number | null;
  reported_sef_collections_php: number | null;
}

export interface LguDssResponse {
  mode: "lgu";
  target_id: string;
  target_name: string;
  lgu_type: string;
  province: string;
  region: string;
  peer_group_id: string;
  peer_group_label: string;
  fiscal_year: number;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  verdict: {
    tier: "priority_1" | "priority_2" | "priority_3";
    label: string;
    severity: "high" | "watch" | "clear";
    root_cause: string;
    rule_trace: string;
    flags: {
      low_execution: boolean;
      zero_execution: boolean;
      ga_granularity: boolean;
      missing_data: boolean;
      carryover_above_100: boolean;
    };
  };
  kpis: {
    reported_sef_collections_php: number | null;
    reported_sef_expenditures_php: number | null;
    net_unspent_sef_proxy_php: number | null;
    execution_ratio_pct: number | null;
    direct_school_share_pct: number | null;
    general_admin_share_pct: number | null;
    peer_median_execution_pct: number | null;
    national_aggregate_execution_pct: number;
    pesos_to_threshold_php: number | null;
    pesos_to_peer_median_php: number | null;
  };
  recommendations: DssRecommendationItem[];
  peer_mentors: DssPeerMentorItem[];
  disclaimer: string;
}

export interface RegionDssResponse {
  mode: "region";
  target_id: string;
  target_name: string;
  fiscal_year: number;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  verdict: {
    tier: "priority_1" | "priority_2" | "priority_3";
    label: string;
    severity: "high" | "watch" | "clear";
    root_cause: string;
    rule_trace: string;
  };
  kpis: {
    reporting_lgus: number;
    reported_sef_collections_php: number | null;
    reported_sef_expenditures_php: number | null;
    net_unspent_sef_proxy_php: number | null;
    aggregate_execution_ratio_pct: number | null;
    median_lgu_execution_ratio_pct: number | null;
    lgus_below_exec_threshold: number;
    zero_spend_lgus: number;
    ga_flagged_lgus: number;
    priority_1_lgus: number;
  };
  regional_education_context: {
    grain_warning: string;
    nat_g6_overall_mps: number | null;
    ner_shs_total_pct: number | null;
    func_lit_2024_pct: number | null;
    flemms_notice: string;
  };
  top_priority_lgus: Array<{
    lgu_id: string;
    lgu_name: string;
    lgu_type: string;
    province: string;
    peer_group_id: string;
    execution_ratio_pct: number | null;
    net_unspent_sef_proxy_php: number | null;
    reported_sef_collections_php: number | null;
    priority_tier: string;
    root_cause: string;
  }>;
  peer_mentors: DssPeerMentorItem[];
  recommendations: DssRecommendationItem[];
  disclaimer: string;
}
