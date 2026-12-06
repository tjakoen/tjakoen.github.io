export type Report = {
  asOf: string;
  hasEvents: boolean;
  cards: [number, string][];
  funnel: { label: string; n: number; pct: number }[];
  features: { name: string; title: string; detail: string; days: number[]; last7: number; total: number }[];
  top: { path: string; n: number }[];
  bottom: { path: string; n: number }[];
  sources: { from: string; n: number }[];
};
export function buildReport(data: { visits?: number; pulledAt?: string; paths?: Record<string, number>; events?: unknown[] }, today?: string): Report;
