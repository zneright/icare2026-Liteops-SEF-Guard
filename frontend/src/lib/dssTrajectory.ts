import type { LGUHistoryPoint } from "../types/api";

export interface TrajectoryPoint {
  year: number;
  executionPct: number;
}

export interface ExecutionScenario {
  id: "hold" | "recent_change" | "illustrative_improvement";
  label: string;
  annualChangePp: number | null;
  points: TrajectoryPoint[];
}

export interface DssTrajectory {
  baselineYear: number | null;
  baselineExecutionPct: number | null;
  observationsUsed: number;
  observedAnnualChangePp: number | null;
  observedFromYear: number | null;
  observedToYear: number | null;
  improvementAssumptionPp: number;
  scenarios: ExecutionScenario[];
}

export function buildDssTrajectory(
  history: LGUHistoryPoint[],
  improvementAssumptionPp = 5,
  horizonYears = 3
): DssTrajectory {
  const observations = history
    .filter(
      (point) =>
        point.cash_execution_ratio_pct !== null &&
        Number.isFinite(point.cash_execution_ratio_pct)
    )
    .sort((a, b) => a.fiscal_year - b.fiscal_year);
  const first = observations[0];
  const latest = observations[observations.length - 1];
  const firstExecution = first?.cash_execution_ratio_pct;
  const latestExecution = latest?.cash_execution_ratio_pct;
  const annualChange =
    first &&
    latest &&
    firstExecution !== null &&
    firstExecution !== undefined &&
    latestExecution !== null &&
    latestExecution !== undefined &&
    latest.fiscal_year > first.fiscal_year
      ? (latestExecution - firstExecution) / (latest.fiscal_year - first.fiscal_year)
      : null;
  const years =
    latest === undefined
      ? []
      : Array.from({ length: Math.max(0, horizonYears) + 1 }, (_, index) => latest.fiscal_year + index);
  const baseline = latest?.cash_execution_ratio_pct ?? null;
  const makePoints = (rate: number | null): TrajectoryPoint[] =>
    baseline === null || rate === null
      ? []
      : years.map((year, index) => ({
          year,
          executionPct: Math.max(0, baseline + rate * index),
        }));

  return {
    baselineYear: latest?.fiscal_year ?? null,
    baselineExecutionPct: baseline,
    observationsUsed: observations.length,
    observedAnnualChangePp: annualChange,
    observedFromYear: annualChange === null ? null : first.fiscal_year,
    observedToYear: annualChange === null ? null : latest.fiscal_year,
    improvementAssumptionPp,
    scenarios: [
      {
        id: "hold",
        label: "Hold latest observed level",
        annualChangePp: 0,
        points: makePoints(0),
      },
      {
        id: "recent_change",
        label: "Continue historical average change",
        annualChangePp: annualChange,
        points: makePoints(annualChange),
      },
      {
        id: "illustrative_improvement",
        label: `Illustrative +${improvementAssumptionPp} pp/year`,
        annualChangePp: improvementAssumptionPp,
        points: makePoints(improvementAssumptionPp),
      },
    ],
  };
}
