export type Report = {
  asOf: string;
  hasEvents: boolean;
  cards: { label: string; value: string; change: number | null; sub: string }[];
  trend: { days: number[]; from: string; to: string };
  funnel: { label: string; n: number; rate: number | null; pct: number }[];
  features: { name: string; title: string; detail: string; days: number[]; last7: number; total: number; change: number | null }[];
  insights: { kind: "good" | "warn" | "info"; text: string }[];
  top: { path: string; n: number }[];
  bottom: { path: string; n: number }[];
  sources: { from: string; n: number }[];
};
export function buildReport(data: { visits?: number; pulledAt?: string; paths?: Record<string, number>; events?: unknown[] }, today?: string): Report;
