// The note series a frontmatter can join (series and seriesOrder), and the reader that validates them.
export const NOTE_SERIES: Readonly<Record<string, { title: string; blurb: string }>> = {
  harbor: {
    title: "The Harbor",
    blurb: "The on-ramp to the learning path: short notes on the basics, in order, for someone who has used a chat assistant and never built their own loop.",
  },
};

export function readSeries(frontmatter: Record<string, unknown>): { id: string; order: number } | null {
  const id = typeof frontmatter.series === "string" ? frontmatter.series.trim() : "";
  const order = Number(frontmatter.seriesOrder);
  if (!id || !Object.hasOwn(NOTE_SERIES, id) || !Number.isInteger(order) || order < 1) return null;
  return { id, order };
}

export interface SeriesMember {
  slug: string;
  title: string;
  order: number;
  published: boolean;
  minutes: number;
  date: string;
  audience: string[];
  tags: string[];
}

export function seriesMembersOf(id: string, all: (SeriesMember & { series: string })[], includeDrafts: boolean): SeriesMember[] {
  return all
    .filter((member) => member.series === id && (includeDrafts || member.published))
    .toSorted((a, b) => a.order - b.order);
}
