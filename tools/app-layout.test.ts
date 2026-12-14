// tools/app-layout.test.ts: the portfolio is an app in an app, so a page is either an app view or a
// document, and a new page has to say which. An app page puts data-app on its body and fills the main
// column (view/components/pages/app/app.css). A document page (an article, the résumé, a talk) keeps the
// article layout and is listed below. A page that is in neither place fails, so a new page cannot slip
// in as a padded column by default. To pass: add data-app to the body, or, only for a real document,
// add the page to DOCUMENT_PAGES with a reason in the commit.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const VIEW = join(import.meta.dir, "..", "view");
const DOCUMENT_PAGES = new Set([
  "pages/404.html",
  "pages/about.html",
  "pages/agents.html",
  "pages/ai-disclosure.html",
  "pages/badges/index.html",
  "pages/batch/index.html",
  "pages/bread/index.html",
  "pages/calendar.html",
  "pages/crumb/index.html",
  "pages/docs/index.html",
  "pages/grain/builder.html",
  "pages/grain/builder/preview.html",
  "pages/grain/index.html",
  "pages/greenroom/index.html",
  "pages/index.html",
  "pages/leading/index.html",
  "pages/mill/index.html",
  "pages/native-github-classroom/docs.html",
  "pages/native-github-classroom/index.html",
  "pages/pantry/index.html",
  "pages/people.html",
  "pages/projects/index.html",
  "pages/proof/index.html",
  "pages/reading.html",
  "pages/resume.html",
  "pages/skills/index.html",
  "pages/talks/a-comment-is-a-cost.html",
  "pages/talks/build-the-floor.html",
  "pages/talks/every-time-it-was-wrong.html",
  "pages/talks/human-centered-design.html",
  "pages/talks/index.html",
  "pages/talks/start-here.html",
  "pages/talks/ten-times-zero.html",
  "pages/teaching/index.html",
]);

function pagesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return pagesUnder(full);
    return name.endsWith(".html") ? [full] : [];
  });
}

const pages = [...pagesUnder(join(VIEW, "pages")), ...pagesUnder(join(VIEW, "unlisted"))].map((f) => ({ rel: relative(VIEW, f), html: readFileSync(f, "utf8") }));

test("every page is an app view or a listed document", () => {
  const undeclared = pages.filter(({ rel, html }) => !/<body[^>]*\bdata-app\b/.test(html) && !/<body[^>]*\bdata-deck-only\b/.test(html) && !DOCUMENT_PAGES.has(rel)).map((p) => p.rel);
  expect(undeclared, "add data-app to the body (app in an app, see view/components/pages/app/app.css), list the page in DOCUMENT_PAGES, or make it a deck (data-deck-only)").toEqual([]);
});

test("the document list holds no page that has since become an app view", () => {
  const stale = pages.filter(({ rel, html }) => /<body[^>]*\bdata-app\b/.test(html) && DOCUMENT_PAGES.has(rel)).map((p) => p.rel);
  expect(stale).toEqual([]);
});
