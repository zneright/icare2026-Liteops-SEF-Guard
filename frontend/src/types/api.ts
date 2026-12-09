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

/* ---------------- DSS model base: triage, validation, cases ---------------- */

export type TrackId = "check_filing" | "hold_clinic" | "fix_reporting" | "monitor";
export type CaseStatus = "open" | "verifying" | "clinic_scheduled" | "resolved" | "validated";

export interface ChronicStatus {
  window: string;
  years_evaluated: number;
  years_below_cutoff: number;
  is_chronic: boolean;
  execution_by_year: Record<string, number | null>;
}

export interface TriageItem {
  /** Decision 1's action for this LGU. */
  decision?: DecisionId | null;
  lgu_id: string;
  lgu_name: string;
  lgu_type: string;
  province: string;
  region: string;
  peer_group_id: string | null;
  peer_group_label: string | null;
  track: TrackId;
  track_label: string;
  track_order: number;
  severity: "high" | "watch" | "clear";
  urgency: "urgent" | "standard" | null;
  triggers: string[];
  trigger_labels: string[];
  execution_pct: number | null;
  ga_share_pct: number | null;
  collections_php: number;
  expenditures_php: number;
  net_unspent_php: number;
  peer_median_execution_pct: number | null;
  peer_gap_pp: number | null;
  peer_gap_php: number | null;
  threshold_gap_php: number | null;
  chronic: ChronicStatus;
  rule_version: string;
  reason: string;
}

export interface TrackSummary {
  label: string;
  lgus: number;
  urgent: number;
  net_unspent_php: number;
  peer_gap_php: number;
}

export interface TriageSummary {
  total_lgus: number;
  chronic_lgus: number;
  by_track: Record<TrackId, TrackSummary>;
  /** Track counts per region (absent in older API builds). */
  by_region?: Record<string, Record<TrackId, number>>;
}

export interface TriageQueryParams {
  exec_threshold_pct?: number;
  ga_threshold_pct?: number;
  track?: TrackId | "";
  decision?: DecisionId;
  region?: string;
  lgu_type?: string;
  peer_group?: string;
  chronic_only?: boolean;
  urgent_only?: boolean;
  search?: string;
  sort_by?: "peer_gap_php" | "net_unspent_php" | "execution_pct" | "track";
  page?: number;
  page_size?: number;
}

export interface TriageListResponse {
  rule_version: string;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  sort_by: string;
  summary: TriageSummary;
  filtered_summary: TriageSummary;
  /** LGUs per Decision 1 action, after the region/search filters. */
  decision_counts?: Partial<Record<DecisionId, number>>;
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  items: TriageItem[];
}

export interface Counterfactual {
  change: string;
  amount_php: number;
  new_track: TrackId;
  text: string;
}

export interface InterventionOption {
  option_id: string;
  recommended: boolean;
  title: string;
  lead_office: string;
  legal_basis: string;
  duration_days: number;
  effort_person_days: number;
  verification_doc: string;
  description: string;
  expected_effect: string;
}

export interface CaseRecord {
  case_id: string;
  lgu_id: string;
  lgu_name: string;
  region: string;
  track: TrackId;
  chosen_option: string;
  status: CaseStatus;
  assigned_office: string;
  due_date: string | null;
  disposition: string | null;
  checklist: string[];
  notes: string;
  rule_version: string;
  exec_threshold_pct: number;
  ga_threshold_pct: number;
  created_at: string;
  updated_at: string;
}

export interface PeerMentor {
  lgu_id: string;
  lgu_name: string;
  lgu_type: string;
  province: string;
  region: string;
  execution_ratio_pct: number | null;
}

/** One action picked from the LGU's own evidence; accepting it needs no typing. */
export interface Recommendation {
  option_id: string;
  title: string;
  lead_office: string;
  legal_basis: string;
  duration_days: number;
  effort_person_days: number;
  verification_doc: string;
  due_date: string;
  success_target: string;
  why: string[];
  confidence: "high" | "medium" | "low";
  confidence_reason: string;
  mentors: PeerMentor[];
  /** Planned-saving check to do first (RA 7160 Secs. 99, 100(c), 272); null when not relevant. */
  first_check?: string | null;
  suggested_note: string;
}

export type TimingVerdict = "mostly_timing" | "partly_timing" | "not_timing" | "unknown" | "not_applicable";

/** "Was it just spent later?" test from the LGU's own BLGF figures. */
export interface TimingCheck {
  base_year: number;
  next_year: number;
  rolling_window: string;
  rolling_execution_pct: number | null;
  unspent_base_php: number | null;
  next_year_execution_pct: number | null;
  next_year_extra_spend_php: number | null;
  caught_up_php: number | null;
  caught_up_pct: number | null;
  lag_adjusted_execution_pct: number | null;
  next_year_is_preliminary: boolean | null;
  verdict: TimingVerdict;
  verdict_text: string;
}

export interface BenchmarkArea {
  name: string | null;
  lgus?: number;
  aggregate_execution_pct?: number | null;
  median_execution_pct?: number | null;
  aggregate_3yr_execution_pct?: number | null;
}

/** JC No. 1, s. 2025 Sec. 6 benchmarks. */
export interface Benchmarks {
  basis: string;
  base_year: number;
  window: string;
  lgu: { execution_pct: number | null; execution_3yr_pct: number | null };
  province: BenchmarkArea;
  region: BenchmarkArea;
  national: BenchmarkArea;
  note: string;
}

export interface LegalBasisEntry {
  id: string;
  topic: string;
  cite: string;
  source: string;
  says: string;
  use: string;
  source_title?: string;
  url?: string;
}

export interface InterLocalNote {
  text: string;
  neighbors: { lgu_id: string; lgu_name: string; lgu_type: string | null; collections_php: number | null }[];
  neighbors_note: string;
  legal_basis: LegalBasisEntry[];
}

export interface ClinicStep {
  step: number;
  title: string;
  days: string;
  do: string;
  who: string;
  proof: string;
  basis: string;
  exit: string | null;
}

export interface ClinicProtocol {
  name: string;
  one_line: string;
  who: { role: string; why: string; basis: string }[];
  steps: ClinicStep[];
}

export interface CatchUpPair {
  year: number;
  next_year: number;
  next_year_preliminary: boolean;
  lgus_below_cutoff: number;
  unspent_php: number;
  caught_up_php: number;
  caught_up_pct: number | null;
  fully_caught_up_lgus: number;
  fully_caught_up_pct: number | null;
  still_below_next_year_pct: number | null;
  below_over_two_years_pct: number | null;
}

export interface CatchUpTable {
  question: string;
  exec_threshold_pct: number;
  pairs: CatchUpPair[];
  eight_year: { window: string; lgus: number; collections_php: number; expenditures_php: number; gap_php: number; execution_pct: number | null; lgus_below_cutoff: number };
  top_holders: { year: number; lgus: number; unspent_php: number; share_of_unspent_pct: number | null; spent_more_than_collected_next_year: number; next_year_execution_pct: number[]; names: string[] };
  method: string[];
  legal_basis: LegalBasisEntry[];
  hold_clinic?: {
    lgus: number;
    net_unspent_php: number;
    by_verdict: Record<TimingVerdict, { lgus: number; net_unspent_php: number; share_of_unspent_pct: number | null }>;
    labels: Record<TimingVerdict, string>;
  };
}

export interface LguTriageResponse {
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  triage: TriageItem;
  track_definition: { order: number; label: string; verb: string; severity: string; description: string };
  counterfactuals: Counterfactual[];
  /** Absent on older API builds. */
  recommendation?: Recommendation;
  options: InterventionOption[];
  cases: CaseRecord[];
  safeguards: string[];
  /** Absent on older API builds. */
  timing?: TimingCheck;
  benchmarks?: Benchmarks;
  inter_local?: InterLocalNote | null;
  legal_basis?: LegalBasisEntry[];
  clinic_protocol?: ClinicProtocol;
  decision_path?: DecisionPath;
}

export type DecisionId =
  | "verify_filing"
  | "routine_monitoring"
  | "reporting_reconciliation"
  | "confirm_timing"
  | "peer_mentoring"
  | "joint_clinic";

export interface DecisionStep {
  n: number;
  question: string;
  answer: string;
  detail: string;
  ends_with: DecisionId | null;
  reached: boolean;
}

export interface DecisionPath {
  decision: DecisionId;
  label: string;
  plain: string;
  who: string;
  kind: "check" | "report" | "ok" | "timing" | "help";
  steps: DecisionStep[];
}

export interface DecisionBucket {
  lgus: number;
  urgent: number;
  unspent_php: number;
}

export interface DecisionFlowItem extends DecisionBucket {
  id: DecisionId;
  label: string;
  plain: string;
  who: string;
  kind: DecisionPath["kind"];
  duration_days: number;
  effort_person_days_each: number;
  effort_person_days_total: number;
  verification_doc: string;
  legal_basis: string;
}

export interface RegionDecisionRow {
  region: string;
  lgus: number;
  counts: Record<DecisionId, number>;
  buckets?: Record<TaBucketId, number>;
  clinic_unspent_php: number;
  /** This region's share of the national clinic budget. */
  clinic_share: number;
}

export interface DecisionFlow {
  rule_version: string;
  /** The region the counts are limited to; null = national. */
  region?: string | null;
  national_clinics?: number;
  /** Clinics available here: the region's share, or the national budget. */
  clinic_share?: number;
  regions?: RegionDecisionRow[];
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  questions: string[];
  nodes: Record<
    "all" | "report_incomplete" | "report_complete" | "spent_enough" | "spent_below" | "spent_next_year" | "still_stuck",
    DecisionBucket
  >;
  timing_verdicts_below: Record<string, number>;
  decisions: DecisionFlowItem[];
}

export interface ValidationRule {
  rule_id: string;
  label: string;
  flagged_lgus: number;
  flagged_still_below_pct: number | null;
  unflagged_below_pct: number | null;
  lift: number | null;
  precision_pct: number | null;
  recall_pct: number | null;
  confusion: { tp: number; fp: number; fn: number; tn: number };
}

export interface ValidationResponse {
  question: string;
  base_year: number;
  outcome_year: number;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  evaluated_lgus: number;
  excluded_lgus: number;
  outcome_base_rate_pct: number;
  rules: ValidationRule[];
  caveats: string[];
  rule_version: string;
  /** "Was it spent the next year?" national test; absent on older API builds. */
  catch_up?: CatchUpTable;
}

export interface CaseListResponse {
  total: number;
  status_counts: Record<CaseStatus, number>;
  items: CaseRecord[];
}

export interface CaseCreateRequest {
  lgu_id: string;
  chosen_option: string;
  assigned_office: string;
  actor_office: string;
  due_date?: string | null;
  notes?: string | null;
  exec_threshold_pct?: number;
  ga_threshold_pct?: number;
}

export interface CaseUpdateRequest {
  actor_office: string;
  status?: CaseStatus;
  chosen_option?: string;
  assigned_office?: string;
  due_date?: string | null;
  disposition?: string;
  checklist?: string[];
  notes?: string;
}

export interface CaseAuditEvent {
  event_id: number;
  case_id: string;
  at: string;
  actor_office: string;
  action: string;
  from_status: string | null;
  to_status: string | null;
  detail: Record<string, unknown>;
}

export interface CaseAuditResponse {
  case_id: string;
  append_only: boolean;
  events: CaseAuditEvent[];
}

export type PlanRule = "peer_gap" | "threshold_gap" | "net_unspent" | "peer_gap_pct";

export interface PlanItem {
  lgu_id: string;
  lgu_name: string;
  lgu_type: string;
  province: string;
  region: string;
  peer_group_id: string | null;
  track: TrackId;
  urgency: "urgent" | "standard" | null;
  execution_pct: number | null;
  peer_median_execution_pct: number | null;
  peer_gap_php: number | null;
  threshold_gap_php: number | null;
  net_unspent_php: number;
  trigger_labels: string[];
  reason: string;
  is_chronic: boolean;
  priority_value_php: number;
  rank?: number;
  why_selected?: string;
  why_waiting?: string;
}

export interface PlanQueryParams {
  clinics: number;
  region_cap?: number | null;
  rule?: PlanRule;
  chronic_first?: boolean;
  region?: string;
  exec_threshold_pct?: number;
  ga_threshold_pct?: number;
}

export interface ClinicPlanResponse {
  rule_version: string;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  inputs: {
    clinics: number;
    region_cap: number | null;
    rule: PlanRule;
    rule_label: string;
    chronic_first: boolean;
    region: string | null;
  };
  ordering: string[];
  summary: {
    eligible_lgus: number;
    /** Hold clinic track size and the cases routed to mentoring or late-payment checks (newer API builds). */
    hold_clinic_lgus?: number;
    routed_without_clinic?: { peer_mentoring: number; confirm_timing: number };
    selected_lgus: number;
    unused_clinics: number;
    waiting_lgus: number;
    region_cap_skipped: number;
    chronic_selected: number;
    urgent_selected: number;
    priority_value_covered_php: number;
    priority_value_total_php: number;
    priority_value_covered_pct: number | null;
    net_unspent_covered_php: number;
    regions_covered: number;
    effort_person_days: number;
    clinic_duration_days: number;
  };
  selected: PlanItem[];
  next_in_line: PlanItem[];
  by_region: Array<{ region: string; eligible: number; selected: number; priority_value_php: number }>;
  filing_checks: { lgus: number; note: string; top: PlanItem[] };
  caveats: string[];
  available_rules?: Record<PlanRule, string>;
}

/* ---------- Coverage curve, cutoff sensitivity, 3D map positions ---------- */

export interface PlanCurvePoint {
  clinics: number;
  lgus: number;
  priority_value_covered_php: number;
  priority_value_covered_pct: number | null;
  net_unspent_covered_php: number;
}

export interface PlanCurveResponse {
  rule_version: string;
  eligible_lgus: number;
  priority_value_total_php: number;
  milestones: { pct_50: number | null; pct_80: number | null; pct_90: number | null };
  points: PlanCurvePoint[];
}

export interface SensitivityPoint {
  exec_threshold_pct: number;
  by_track: Record<TrackId, number>;
  urgent: number;
  chronic: number;
}

export interface SensitivityResponse {
  rule_version: string;
  ga_threshold_pct?: number;
  points: SensitivityPoint[];
}

export interface GeoLguPoint {
  lgu_id: string;
  lon: number;
  lat: number;
  province_psgc: number;
  lgu_name: string;
  lgu_type: string;
  province: string;
  region: string;
  track: TrackId;
  /** Decision 1 for this LGU (the same id as the recommended action). */
  decision?: DecisionId | null;
  urgency: string;
  is_chronic: boolean;
  execution_pct: number | null;
  peer_median_execution_pct: number | null;
  peer_gap_php: number | null;
  net_unspent_php: number | null;
  collections_php: number | null;
}

export interface GeoLgusResponse {
  rule_version: string;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  source: { repository: string; commit: string; license: string };
  match_report: {
    lgus: number;
    placed: number;
    placed_pct: number;
    gate_pct: number;
    level: "lgu" | "province";
    methods: Record<string, number>;
    unplaced_lgu_ids: string[];
  };
  points: GeoLguPoint[];
}

export interface GeoProvinceProps {
  psgc: number;
  name: string;
  region_psgc: number;
  lgus?: number;
  hold_clinic?: number;
  check_filing?: number;
  fix_reporting?: number;
  monitor?: number;
  hold_clinic_share_pct?: number;
  median_execution_pct?: number | null;
  net_unspent_php?: number;
  peer_gap_php?: number;
}

export interface GeoProvincesResponse {
  type: "FeatureCollection";
  features: Array<{ type: "Feature"; properties: GeoProvinceProps; geometry: { type: string; coordinates: unknown } }>;
}

export type TaBucketId = "deploy_ta" | "verify_reporting" | "routine_monitoring";

export interface SavedDecision {
  lgu_id: string;
  region: string;
  status: "approve" | "change" | "skip";
  override_action: DecisionId | null;
  rationale: string;
  reviewer_role: string;
  exec_threshold_pct: number;
  ga_threshold_pct: number;
  updated_at: string;
}

export interface DecisionUpsertRequest {
  status: "approve" | "change" | "skip";
  override_action?: DecisionId | null;
  rationale?: string;
  reviewer_role?: string;
  exec_threshold_pct?: number;
  ga_threshold_pct?: number;
}

export interface CapacitySummary {
  capacity_days_budget: number;
  allocated_priority_ta_days?: number;
  is_constrained: boolean;
  priority_ta_person_days_total: number;
  team_person_days_total: number;
  wave_1_lgus: number;
  wave_2_lgus: number;
  wave_1_person_days: number;
  wave_1_unspent_php: number;
  wave_1_share_of_priority_unspent_pct: number;
  wave_1_share_of_region_unspent_pct: number;
}

export interface BucketSummary {
  id: TaBucketId;
  label: string;
  title: string;
  subtitle: string;
  lgus: number;
  unspent_php: number;
  share_of_region_unspent_pct: number;
  person_days: number;
}

export interface DecisionReadiness {
  must_review_decided: number;
  must_review_total: number;
  quick_review_decided: number;
  quick_review_total: number;
  total_decided: number;
  total_actionable: number;
}

/** One LGU in a region plan (most needed first). */
export interface RegionPlanRow {
  rank: number;
  lgu_id: string;
  lgu_name: string;
  lgu_type: string;
  province: string;
  decision: DecisionId;
  ta_bucket?: TaBucketId;
  action: string;
  plain: string;
  review: "must_review" | "quick_review" | "skip";
  review_label: string;
  review_check: string;
  clinic_order: number | null;
  wave?: "wave_1" | "wave_2" | null;
  urgent: boolean;
  chronic: boolean;
  years_below: number | null;
  years_evaluated: number | null;
  execution_pct: number | null;
  peer_median_execution_pct: number | null;
  collections_php: number | null;
  unspent_php: number;
  peer_gap_php: number | null;
  ga_share_pct: number | null;
  timing_verdict: string | null;
  reason: string;
  answers: { question: string; answer: string; detail: string }[];
  why: string[];
  who: string;
  duration_days: number;
  effort_person_days: number;
  due_date: string;
  proof: string;
  success_target: string;
  mentor: string | null;
  first_check: string | null;
  saved_decision?: SavedDecision | null;
}

export interface RegionPlanResponse {
  rule_version: string;
  region: string;
  thresholds: { exec_threshold_pct: number; ga_threshold_pct: number };
  summary: {
    lgus: number;
    collections_php: number;
    expenditures_php: number;
    execution_pct: number | null;
    national_execution_pct: number | null;
    unspent_php: number;
    urgent: number;
    chronic: number;
    must_review: number;
    quick_review: number;
    skip: number;
    clinics: number;
    clinic_unspent_php: number;
    team_person_days: number;
    top3_unspent_share_pct: number;
  };
  clinic_basis: string;
  bucket_counts?: Record<TaBucketId, BucketSummary>;
  capacity_summary?: CapacitySummary;
  decision_readiness?: DecisionReadiness;
  by_decision: {
    id: DecisionId;
    ta_bucket?: TaBucketId;
    label: string;
    lgus: number;
    urgent: number;
    unspent_php: number;
    review: RegionPlanRow["review"];
    who: string;
    duration_days: number;
    person_days: number;
  }[];
  national_counts: Record<DecisionId, number>;
  provinces: { province: string; lgus: number; act: number; clinics: number; unspent_php: number; collections_php: number }[];
  findings: string[];
  review_levels: Record<string, string>;
  rows: RegionPlanRow[];
  lgus?: RegionPlanRow[];
  caveats: string[];
}
