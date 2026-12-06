/** View 2 — SEF Execution Explorer & LGU Profile.
 * Consumes paginated GET /api/lgus and detail GET /api/lgus/{lgu_id}.
 */

import { useEffect, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import type { ExplorerFilterPreset } from "../../App";
import type { WorkspaceTab } from "../../components/layout/ApplicationShell";
import { api } from "../../lib/api";
import { formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type { LGUListResponse } from "../../types/api";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  Pagination,
  SourceCitation,
  StatusBadge,
} from "../../components/ui/Primitives";

const REGIONS = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

export function LguExplorerView({
  preset = null,
  onClearPreset,
  onReturnToOrigin,
  onOpenLgu,
  onAnalyzeInDss,
}: {
  preset?: ExplorerFilterPreset | null;
  onClearPreset?: () => void;
  onReturnToOrigin?: (view: WorkspaceTab) => void;
  onOpenLgu: (lguId: string) => void;
  onAnalyzeInDss?: (lguId: string) => void;
}) {
  const [search, setSearch] = useState(preset?.search ?? "");
  const [region, setRegion] = useState(preset?.region ?? "");
  const [lguType, setLguType] = useState(preset?.lguType ?? "");
  const [peerGroup, setPeerGroup] = useState(preset?.peerGroup ?? "");
  const [flag, setFlag] = useState(preset?.flag ?? "");
  const [sortBy, setSortBy] = useState("reported_sef_collections_php");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<LGUListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!preset) return;
    setSearch(preset.search ?? "");
    setRegion(preset.region ?? "");
    setLguType(preset.lguType ?? "");
    setPeerGroup(preset.peerGroup ?? "");
    setFlag(preset.flag ?? "");
    setPage(1);
  }, [preset?.nonce]);

  const loadLgus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLgus({
        search: search.trim() || undefined,
        region: region || undefined,
        lgu_type: lguType || undefined,
        peer_group: peerGroup || undefined,
        flag: flag || undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: 20,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load LGU records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLgus();
  }, [search, region, lguType, peerGroup, flag, sortBy, sortOrder, page]);

  const resetFilters = () => {
    setSearch("");
    setRegion("");
    setLguType("");
    setPeerGroup("");
    setFlag("");
    setPage(1);
    onClearPreset?.();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="SEF Execution Explorer"
        subtitle="Inspect individual FY2023 LGU Special Education Fund collections, expenditures, execution ratios, and reporting disaggregation flags. Select any LGU to open its full Three-Pillar Profile and Human Verification Checklist."
        badge={data ? `${data.total.toLocaleString()} Matching LGUs` : "FY2023"}
      />

      {preset?.originLabel && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-forest/30 bg-forest-tint/40 px-3.5 py-2 text-xs">
          <span className="text-ink">
            Active investigation context from <strong className="text-forest">{preset.originLabel}</strong>.
            {preset.region && " Regional learning indicators remain regional grain and are not LGU outcomes."}
          </span>
          <div className="flex items-center gap-3">
            {preset.originView && onReturnToOrigin && (
              <button
                type="button"
                onClick={() => onReturnToOrigin(preset.originView!)}
                className="inline-flex items-center gap-1 font-medium text-forest hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Return to {preset.originLabel.split(" (")[0]}
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="font-medium text-ink-muted hover:text-ink hover:underline"
            >
              Clear Context
            </button>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <label htmlFor="lgu-search" className="sr-only">Search LGU or Province</label>
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              id="lgu-search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search LGU or province..."
              className="w-full rounded border border-border bg-canvas py-1.5 pl-8 pr-3 text-xs text-ink focus:border-forest focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by region"
            value={region}
            onChange={(e) => { setRegion(e.target.value); setPage(1); }}
            className="rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All Regions (17)</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <select
            aria-label="Filter by LGU type"
            value={lguType}
            onChange={(e) => { setLguType(e.target.value); setPage(1); }}
            className="rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All LGU Types</option>
            <option value="Province">Province</option>
            <option value="City">City</option>
            <option value="Municipality">Municipality</option>
          </select>

          <select
            aria-label="Filter by poverty peer cluster"
            value={peerGroup}
            onChange={(e) => { setPeerGroup(e.target.value); setPage(1); }}
            className="rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All Poverty Contexts</option>
            <option value="CLUSTER_3">Cluster 3 (30–39.9%)</option>
            <option value="CLUSTER_4">Cluster 4 (20–29.9%)</option>
            <option value="CLUSTER_5">Cluster 5 (10–19.9%)</option>
            <option value="CLUSTER_6">Cluster 6 (&lt;10%)</option>
            <option value="NCR_CONTEXTUAL_CLUSTER_6">NCR District Context</option>
          </select>

          <select
            aria-label="Filter by diagnostic flag"
            value={flag}
            onChange={(e) => { setFlag(e.target.value); setPage(1); }}
            className="rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All Diagnostic Statuses</option>
            <option value="low_execution">Execution &lt; 50%</option>
            <option value="zero_execution">Zero Execution (Coll &gt; 0)</option>
            <option value="ga_concentration">General Admin ≥ 95%</option>
            <option value="insufficient_data">Insufficient / Anomalous</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="sort-by" className="text-ink-muted">Sort by:</label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded border border-border bg-canvas px-2 py-1 text-xs"
            >
              <option value="reported_sef_collections_php">SEF Collections</option>
              <option value="reported_sef_expenditures_php">SEF Expenditures</option>
              <option value="current_year_cash_execution_ratio_pct">Cash Execution %</option>
              <option value="net_unspent_sef_proxy_php">Net Unspent Proxy</option>
              <option value="lgu_name">LGU Name</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === "asc" ? "desc" : "asc"))}
              className="rounded border border-border bg-canvas px-2 py-1 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              {sortOrder === "asc" ? "Ascending" : "Descending"}
            </button>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-medium text-forest hover:underline"
          >
            Reset Filters
          </button>
        </div>
      </div>

      {/* Table */}
      {loading && <LoadingSkeleton rows={6} />}
      {error && <ErrorState message={error} onRetry={loadLgus} />}
      {!loading && !error && data && data.items.length === 0 && (
        <EmptyState
          title="No Matching LGUs"
          message="No FY2023 LGU records match your active filters. Try clearing one or more filters."
        />
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
                  <th className="py-2 pr-3">LGU</th>
                  <th className="py-2 pr-3">Province / Region</th>
                  <th className="py-2 pr-3">Poverty Context</th>
                  <th className="py-2 pr-3 text-right">Collections</th>
                  <th className="py-2 pr-3 text-right">Expenditures</th>
                  <th className="py-2 pr-3 text-right">Cash Exec %</th>
                  <th className="py-2 pr-3">Diagnostic Signal</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.items.map((item) => (
                  <tr
                    key={item.lgu_id}
                    onClick={() => onOpenLgu(item.lgu_id)}
                    className="cursor-pointer transition-colors hover:bg-forest-tint/40"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-forest">{item.lgu_name}</div>
                      <div className="text-[11px] text-ink-muted">{item.lgu_type}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-ink">{item.province}</div>
                      <div className="text-[11px] text-ink-muted">{item.region}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-ink">{formatPeerGroupShort(item.peer_group_id)}</div>
                      <div className="text-[11px] text-ink-muted">
                        CV: {item.cv_2023_reliability_bracket ?? "N/A"}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatPhpCompact(item.reported_sef_collections_php)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatPhpCompact(item.reported_sef_expenditures_php)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                      {(() => {
                        const sev = getExecutionSeverity(item.current_year_cash_execution_ratio_pct, 50);
                        return (
                          <span
                            title={`Execution tier: ${sev.label}`}
                            className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${sev.lightBadgeClass}`}
                          >
                            {formatPct(item.current_year_cash_execution_ratio_pct)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        label={item.diagnostic_status}
                        tone={
                          item.insufficient_data_flag
                            ? "neutral"
                            : item.zero_execution_flag || item.general_administration_concentration_flag
                            ? "caution"
                            : item.current_year_cash_execution_ratio_pct !== null &&
                              item.current_year_cash_execution_ratio_pct < 50
                            ? "caution"
                            : "ok"
                        }
                      />
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onAnalyzeInDss && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAnalyzeInDss(item.lgu_id);
                            }}
                            aria-label={`Analyze ${item.lgu_name} in DSS`}
                            className="rounded bg-forest px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
                          >
                            Analyze in DSS
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenLgu(item.lgu_id);
                          }}
                          aria-label={`Inspect ${item.lgu_name} profile`}
                          className="rounded border border-forest/30 bg-forest-tint/40 px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={data.page}
            totalPages={data.total_pages}
            total={data.total}
            onPageChange={setPage}
          />

          <SourceCitation
            source="BLGF LIFT (lgu_sef_2009_2025, lgu_finance_1992_2025) & PSA 2023 Poverty Typology"
            period="FY2023"
            grain="Individual LGU with Provincial Poverty Context"
            note={data.warnings.provincial_context}
          />
        </div>
      )}
    </div>
  );
}
