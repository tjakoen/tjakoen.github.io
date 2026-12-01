// tools/social-card-theme.ts — the palette and host shared by every LinkedIn card generator.
//
// The cards are drawn from scratch rather than screenshotted, so they carry no design tokens from the
// page; these four colours and the host in the footer are the family that makes them read as one set.
// The host comes from SITE so a change of address reaches the cards, instead of the old host surviving
// in five files because it was typed into each one.
import { SITE } from "../src/seo.ts";

export const CARD: Record<"paper" | "ink" | "muted" | "line" | "host", string> = {
  paper: "#E2E0D8",
  ink: "#1C1B17",
  muted: "#6E6C64",
  line: "rgba(28,27,23,.18)",
  host: new URL(SITE.origin).host,
};
