// portfolio/ai/builder-canvas.ts — /grain/builder, composing in the browser. This is the phase that makes
// the demo work where it actually lives.
//
// WHAT WAS BROKEN. The published /grain/builder has never done anything. The demo is a GET round trip the
// SERVER interprets and this site exports to static hosting, so dist/grain/builder/index.html is a single
// file frozen at the empty state, no ?ask= variant is exported, and GitHub Pages has no server to
// interpret one. Every Examples link and every desk-driven build has landed on an empty page for
// the page's whole life. It worked in dev and only in dev.
//
// WHAT THIS DOES ABOUT IT, and the two rules it will not break.
//
// It does not re-implement the matcher. block-set.ts, composition.ts and builder-page.ts are pure
// and client-safe, so the browser imports the SAME modules the server calls. The closed set, the
// three layout words, the refusals and the page's own state flags are decided once, in TypeScript,
// and the answer is identical on both sides because it is the same answer.
//
// It does not re-implement the renderer. The page ships every block pre-rendered once by the real
// server-side renderer, hidden, as a template library (ai/canvas.ts renderLibrary). Composing
// clones a node from there and fills it through the same data-field and data-bind-* attributes the
// template carries (ai/canvas-dom.ts). Structure was decided by the one engine before the browser
// woke up.
//
// WITH JAVASCRIPT OFF, on the live server, nothing here runs and nothing is lost: the composer is a
// plain GET form and the server renders the same canvas. On a static host with JavaScript off the
// page stays empty and honest, which is what it always was.
import {
  addFromPlan, emptyComposition, fromDocument, moveBlock, removeBlock, setSpan,
  type PageComposition,
} from "./composition.ts";
import { BLOCK_COMPONENTS, FORM_COMPONENT, blockCopyLimit, isSpan, matchBlocks, sanitizeBlockCopy, type Block } from "./block-set.ts";
import {
  briefAnchors, briefAnchorsMissingFromDraft, blockPlanSchema, completeWithin, composeMessage,
  readModelPlan, reconcileBuildPlan, termsOutsideBrief,
} from "./block-composer.ts";
import {
  bylineFrom, exportJson, exportPage, exportTags, PREVIEW_HANDOVER_KEY, PREVIEW_HANDOVER_TTL,
  type PreviewHandover,
  type Byline, type ExportBlock, type ExportFile,
} from "./builder-export.ts";
import { isCopyEditRequest, looksLikeAnEdit } from "./block-command.ts";
import { blockEditManifest, blockEditSchema, blockIntentCorrection, blockIntentRecovery, blockMessage, blockTargetMismatch, inWords, isBlockEditQuestion, readModelMove, type BlockIntent, type BlockIntentCorrection, type BlockIntentRecovery } from "./block-reasoner.ts";

// grain's model boundary and its live-DOM manifest, pulled by URL because the module server refuses
// a bare import in the browser — the same shape desk-door.ts uses for the door, the kit and the chat
// transport.
//
// These are grain's, deliberately: the prompt the model is handed, the parser that pulls a move out
// of whatever it says, and the validator that checks that move against what is actually on the
// screen. A portfolio copy of any of the three would be a second opinion about what is legal, and
// the manifest is the only thing that knows.
//
// LAZY, and that was measured rather than preferred. Loading them at the top means a top-level
// await, which defers this whole module's evaluation and therefore `boot()` — and boot is what
// installs the MutationObserver that notices an AI edit. An op that lands in that gap is silently
// missed, which is exactly the failure the observer exists to close. A span test that had been
// green all day went red on the first version of this file. Nothing needs grain until an edit is
// actually being read, and by then a model call is about to cost far more than an import.
type GrainModel = typeof import("@tjakoen/grain/ai/model.ts");
type GrainManifest = typeof import("@tjakoen/grain/ai/manifest-dom.ts");
let grainPair: Promise<[GrainModel, GrainManifest]> | null = null;
const loadGrain = (): Promise<[GrainModel, GrainManifest]> => {
  grainPair ??= Promise.all([
    import(new URL("../../grain/ai/model.js", import.meta.url).href) as Promise<GrainModel>,
    import(new URL("../../grain/ai/manifest-dom.js", import.meta.url).href) as Promise<GrainManifest>,
  ]);
  return grainPair;
};
import { viewOf, type BuilderView } from "./builder-page.ts";
import {
  BLOCK_ID_ATTR, CANVAS_SURFACE, CELL_CLASS, LIBRARY_CLASS, REPEATS, SPAN_ATTR, SURFACE_ATTR,
  TEMPLATE_ATTR, blockSurface, fillTree, restoreSurfaces,
} from "./canvas-dom.ts";

const nameByComponent: Record<string, string> = {
  "block-lede": "lede", "block-card": "card", "block-callout": "callout",
  "block-stat": "stat", "block-form": "form",
};

/** Use the bounded word matcher when inference is unavailable, then apply the same exclusion and
 *  source-copy rules as the model path. A fallback must keep the requested content and constraints,
 *  even though it cannot infer the visitor's intended order. */
function addFromWords(comp: PageComposition, ask: string): PageComposition {
  const matchedNames = matchBlocks(ask).blocks
    .map((block) => nameByComponent[block.component])
    .filter((name): name is string => Boolean(name));
  const plan = reconcileBuildPlan(ask, matchedNames, []);
  return addFromPlan(comp, plan.names, ask, null, plan.copies.map(({ copy }) => copy), true);
}

/** The page's own chrome binds over the VIEW; a block binds over its own DATA; the composer binds
 *  over its one-item spec. Filling the board must therefore stop at all three, or the view's data
 *  would be walked into markup that means something else and every label would quietly go blank. */
const FILL_SKIP = `.canvas, .wb__rows, .builder-unsupported, .${LIBRARY_CLASS}, .builder-composer`;

const $ = <T extends Element>(sel: string, root: ParentNode = document): T | null => root.querySelector<T>(sel);

/** The one door, as the dispatcher island publishes it (grain's ai-dispatch.js, `window.grain.door`).
 *
 *  Reached through the public seam rather than by importing a door module, because that seam is the
 *  point: a click on a rail button, an Intent from the desk and an Intent from this page's prompt
 *  bar all go out the same wire, inherit the same validation and come back as the same render ops.
 *  A page that composed its own door would be a second way in, and this page has argued against
 *  having one since the composer was written. */
interface GrainDoor {
  submit(action: string, target: string, payload?: Record<string, unknown>, trigger?: Element | null): void;
  /** Whether the reply channel actually came up. Honest, set by outcome, never assumed. */
  online(): boolean;
}
const grainDoor = (): GrainDoor | null =>
  (window as unknown as { grain?: { door?: GrainDoor } }).grain?.door ?? null;

/** The DESK's model, as desk-door.ts publishes it. One structured completion, no conversation.
 *
 *  Its absence is the honest offline signal and is treated as one: this page says the desk cannot
 *  run rather than reaching for a word list that is not the model. That was the owner's call on
 *  2026-08-14, and the reason is that a silent fallback would let the page claim an AI edit for
 *  something no AI touched. */
interface DeskModel { complete(prompt: string, schema?: Record<string, unknown>): Promise<string | null> }
const deskModel = (): DeskModel | null =>
  (window as unknown as { desk?: DeskModel }).desk ?? null;

// ---------------------------------------------------------------------------------------------
// Cloning and filling one block
// ---------------------------------------------------------------------------------------------

function templateFor(library: Element, name: string): Element | null {
  const holder = $(`[${TEMPLATE_ATTR}="${name}"]`, library);
  return holder?.firstElementChild ?? null;
}

/** One component, cloned from the library and filled. Recursive, because a form nests controls and
 *  a choice nests options, and REPEATS is the whole of what this knows about that: which list, which
 *  template, which container. Everything else about the markup was settled by the renderer. */
function build(library: Element, name: string, data: unknown): Element | null {
  const tpl = templateFor(library, name);
  if (!tpl) return null;
  const node = tpl.cloneNode(true) as Element;
  restoreSurfaces(node);
  fillTree(node, data);
  for (const rule of REPEATS[name] ?? []) {
    const items = (data as Record<string, unknown>)?.[rule.list];
    if (!Array.isArray(items)) continue;
    const into = rule.into ? $(rule.into, node) : node;
    if (!into) continue;
    for (const item of items) {
      const child = build(library, rule.template, item);
      if (child) into.append(child);
    }
  }
  return node;
}

/** Keep the example prompts in step with the live composition. The measured b3 prompt only makes
 *  sense while that address exists, and an empty page should explain how to reach the example first. */
function syncTryEdits(board: Element, blocks: readonly Block[]): void {
  const examples = $("[data-builder-try-edits]", board);
  const moveExample = $("[data-builder-move-example]", board);
  const moveNote = $("[data-builder-move-note]", board);
  const hasBlocks = blocks.length > 0;
  const hasB3 = blocks.some((block) => block.id === "b3");
  if (examples) examples.toggleAttribute("hidden", !hasBlocks);
  if (moveExample) moveExample.toggleAttribute("hidden", !hasB3);
  if (moveNote) moveNote.toggleAttribute("hidden", !hasB3);
}

/** One block in its grid cell. The cell is three attributes rather than a cloned template because
 *  it holds no content of its own, and both writers get its class and attribute names from the same
 *  constants (canvas-dom.ts) so the server's cell and this one cannot drift apart. */
function cellFor(library: Element, block: Block): Element | null {
  const inner = build(library, block.component, block.data);
  if (!inner) return null;
  const cell = document.createElement("div");
  cell.className = CELL_CLASS;
  cell.setAttribute(SPAN_ATTR, block.span);
  cell.setAttribute(BLOCK_ID_ATTR, block.id);
  // The address, and it is here because the verbs exist: block.remove, block.span and block.move
  // landed in grain's contract first. An address that arrives before a working verb advertises an
  // operation nothing can perform, which is the tick box's lesson (grain plans/check-set-op.md).
  cell.setAttribute(SURFACE_ATTR, blockSurface(block.id));
  cell.append(inner);
  return cell;
}

// ---------------------------------------------------------------------------------------------
// Painting the page from a view
// ---------------------------------------------------------------------------------------------

/** Rebuild the canvas and re-apply the page's own bindings. The canvas is rebuilt whole rather than
 *  appended to: a composition is small, one code path is easier to trust than two, and reorder and
 *  delete (a later phase) need the whole-rebuild path anyway. */
function paint(board: Element, canvas: Element, rail: Element, library: Element, view: BuilderView): void {
  canvas.replaceChildren(...view.blocks.map((b) => cellFor(library, b)).filter((c): c is Element => c !== null));
  repaintChrome(board, rail, library, view);
}

/** Everything about the page EXCEPT the canvas: the rail's rows, the counts, the flags, the spec.
 *  Split out because reconciling after an AI op must not rebuild the canvas — the dispatcher already
 *  changed it, and rebuilding would throw away the AI ink it put on the cell it touched. */
function repaintChrome(board: Element, rail: Element, library: Element, view: BuilderView): void {
  rail.replaceChildren(...view.rows.map((r) => build(library, "block-row", r)).filter((n): n is Element => n !== null));
  syncTryEdits(board, view.blocks);
  // The Can't build list, rebuilt from the library the same way the rail's rows are. It was
  // server-only until 2026-08-19, which meant a prompt typed into the page raised the Can't build
  // head over an empty list: the page that argues hardest about saying out loud what it will not
  // fake was, in the browser, saying nothing. An imported file is where that had to be fixed, since
  // a named refusal is the whole of what import owes a hand-edited document.
  const refusals = $('[data-surface="builder-refusals"]', board);
  refusals?.replaceChildren(
    ...view.unsupported.map((r) => build(library, "builder-refusal", r)).filter((n): n is Element => n !== null),
  );
  fillTree(board, view, FILL_SKIP);
}

/** Apply one rail button to the composition. The ops are the pure functions composition.ts has had
 *  since the day it was written, and until now nothing but a test had ever called one: the canvas
 *  was append-only, so every mistake was permanent until you started the page over. That, more than
 *  any amount of chrome, is what stopped this page feeling like a builder.
 *
 *  An unrecognized op returns the composition unchanged rather than throwing, which matches what
 *  every function it calls already does with an id that is not there. */
function applyOp(comp: PageComposition, op: string, id: string): PageComposition {
  if (op === "remove") return removeBlock(comp, id);
  if (op.startsWith("span:")) {
    const span = op.slice("span:".length);
    return isSpan(span) ? setSpan(comp, id, span) : comp;
  }
  if (op === "move:up" || op === "move:down") {
    const from = comp.blocks.findIndex((b) => b.id === id);
    if (from === -1) return comp;
    return moveBlock(comp, id, op === "move:up" ? from - 1 : from + 1);
  }
  return comp;
}

/** The composition the approved GRAIN operation should leave behind. This predicts the result for
 *  verification only; the live edit still travels through GRAIN's dispatcher. */
function expectedAfterIntent(comp: PageComposition, command: BlockIntent): PageComposition | null {
  const id = command.surface.replace(/^block:/, "");
  if (command.action === "block.remove") return removeBlock(comp, id);
  if (command.action === "block.span") {
    return isSpan(command.payload.span) ? setSpan(comp, id, command.payload.span) : null;
  }
  const direction = command.payload.direction;
  if (direction !== "up" && direction !== "down") return null;
  const index = comp.blocks.findIndex((block) => block.id === id);
  if (index < 0) return null;
  return moveBlock(comp, id, direction === "up" ? index - 1 : index + 1);
}

function intentLabel(command: BlockIntent): string {
  const id = command.surface.replace(/^block:/, "");
  if (command.action === "block.remove") return `Drop ${id}`;
  if (command.action === "block.span") return `Set ${id} to ${String(command.payload.span)} width`;
  return `Move ${id} ${String(command.payload.direction)}`;
}

/** Read the composition back off the canvas.
 *
 *  THE REASON THIS EXISTS, and it is the whole of what wiring the AI to a block costs. The AI does
 *  not call these functions. It raises an Intent, grain's reasoner answers with a render op, and
 *  grain's dispatcher applies that op to the addressed cell — because a reasoner reaching into this
 *  module's variables would be the privileged AI-to-DOM back channel the architecture refuses. So
 *  after an op the DOM is right and this module's `state` is stale, and a stale state is not a
 *  cosmetic problem: the next prompt would append to a composition that still holds the block the
 *  AI just removed, and it would come back.
 *
 *  The split is deliberate. The DOM is the authority on WHICH blocks are here, in what order, at
 *  what span, because that is exactly what the three verbs change. `known` stays the authority on
 *  each block's DATA, because rendered markup cannot be read back into a block's data object
 *  without guessing, and guessing is how a form block loses its spec. */
function readComposition(canvas: Element, known: PageComposition): PageComposition {
  const byId = new Map(known.blocks.map((b) => [b.id, b]));
  const blocks: Block[] = [];
  for (const cell of canvas.children) {
    const id = cell.getAttribute(BLOCK_ID_ATTR);
    const block = id ? byId.get(id) : undefined;
    if (!block) continue;                       // a cell this build did not put there is not a block
    const span = cell.getAttribute(SPAN_ATTR);
    blocks.push(isSpan(span) ? { ...block, span } : block);
  }
  return { blocks, refusals: known.refusals };
}

/** Whether two compositions differ in anything the canvas can show. Cheap and total: ids in order,
 *  plus each span. Data cannot change under us, because no verb changes it. */
const sameShape = (a: PageComposition, b: PageComposition): boolean =>
  a.blocks.length === b.blocks.length &&
  a.blocks.every((x, i) => x.id === b.blocks[i]!.id && x.span === b.blocks[i]!.span);

// ---------------------------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------------------------

/** What the page already holds, read back off the page itself.
 *
 *  The Spec pane prints the composition document, so the page is already carrying its own state in
 *  a form an import understands, and reading it back is cheaper and more honest than embedding a
 *  second copy for a script. An empty pane means the server rendered nothing, which is either the
 *  empty state or a static host that never saw the prompt; the caller tells those apart by whether
 *  the URL carries an ask. */
function stateFromPage(): PageComposition {
  const printed = $('[data-surface="builder-spec"]')?.textContent?.trim();
  if (!printed) return emptyComposition();
  try {
    return fromDocument(JSON.parse(printed), BLOCK_COMPONENTS);
  } catch {
    // A pane that is not JSON is a page this build did not render. Starting empty is the safe
    // direction: the visitor's next prompt still works, where a throw here would kill the composer.
    return emptyComposition();
  }
}

function boot(): void {
  const board = $(".board");
  const canvas = $(`[data-surface="${CANVAS_SURFACE}"]`);
  const rail = $('[data-surface="builder-rail"]');
  const library = $(`.${LIBRARY_CLASS}`);
  const composer = $<HTMLFormElement>(".builder-composer");
  if (!board || !canvas || !rail || !library || !composer) return;

  let state = stateFromPage();
  const askInURL = new URLSearchParams(location.search).get("ask")?.trim() ?? "";

  // THE STATIC-HOST CASE, and the whole reason this file exists: the address carries a prompt and
  // the page came back with nothing on it, because the host froze one file and serves it whatever
  // the query string says. Compose it here.
  if (askInURL && state.blocks.length === 0) {
    state = addFromWords(state, askInURL);
    paint(board, canvas, rail, library, viewOf(state, askInURL));
    // The composer holds the prompt that produced the page, so a visitor edits rather than retypes.
    // It is set here rather than through the fill, because the composer binds over its own one-item
    // spec and the fill walking it with the view's data would blank it. On the live server the
    // server already seeded it; on a static host nobody had, and the box came up empty under a page
    // it had supposedly built.
    const box = $<HTMLTextAreaElement>("textarea", composer);
    if (box && !box.value) box.value = askInURL;
  }

  /** The prompt that last COMPOSED this page, which is not the same thing as what is in the box.
   *
   *  A repaint needs the page's own prompt: the one the canvas is showing, echoed back as "this is
   *  what produced it" and run past the refusal tables for anything the description asked for and
   *  did not get. An edit command is typed into the same box and is none of those things, so a
   *  repaint that read the box would relabel the page with "drop the second card" and then hand
   *  that sentence to a matcher looking for components in it. */
  let pageAsk = askInURL;
  // A live server may have rendered the page before this module runs. Bring the example controls
  // into the same state as a browser-composed page without rebuilding its already-correct canvas.
  syncTryEdits(board, state.blocks);

  // -------------------------------------------------------------------------------------------
  // Undo
  // -------------------------------------------------------------------------------------------
  // WHY THIS IS HERE, and it is a correctness device rather than a convenience. Measured on
  // 2026-08-19 against the live model: asked for a change no verb can serve, it reached for a verb
  // anyway and removed a block nobody had mentioned, once in four tries. The obvious guard, refusing
  // to resolve a short address for a destructive verb, was written and then measured too, and it
  // took the one edit the model did land with it, because that edit was a drop written short. The
  // edit path now asks the visitor to approve the named operation before it reaches GRAIN. Undo
  // remains useful for an approved choice that still turns out to be wrong, and for rail actions.
  //
  // A STACK OF WHOLE COMPOSITIONS, not a log of inverse ops. A composition is a small immutable
  // value and every mutation here already produces a new one, so keeping the old one is free and
  // exact. An inverse-op log would have to reconstruct where a removed block sat and what data it
  // held, which is the same guessing readComposition refuses to do.
  //
  // It records what the DESK did as well as what a press did, and that is the whole point: the
  // handshake below pushes before it adopts the DOM's new shape, so a block the model removed comes
  // back with its data intact.
  // Named for what it is rather than `history`, which is the global this file also uses to keep
  // the address in step with the latest prompt. One of those two shadowing the other is a bug that
  // typechecks in plenty of codebases; here tsc caught it, and the fix is the clearer name anyway.
  const undoStack: PageComposition[] = [];
  const undoButton = $<HTMLButtonElement>("[data-undo]", composer);

  /** Show the button exactly when there is something behind it. Visible therefore means pressable,
   *  which is why nothing here is ever disabled: a permanently greyed control is furniture. */
  const showUndo = (): void => {
    if (undoButton) undoButton.hidden = undoStack.length === 0;
  };

  /** Remember the composition as it stands, before something changes it. Capped, because a session
   *  that composes for an hour should not hold every intermediate page in memory, and nobody undoes
   *  fifty steps on a demo. */
  const remember = (before: PageComposition): void => {
    undoStack.push(before);
    if (undoStack.length > 20) undoStack.shift();
    showUndo();
  };

  /** What the last prompt was READ as, said in one line above the note.
   *
   *  Written straight to the element rather than bound through the view, because the view is
   *  repainted every time an op lands, and the op that lands is the one this line is announcing: a
   *  bound line would blank itself at the exact moment it came true. */
  const saidLine = $('[data-surface="builder-said"]');
  const proposalPanel = $('[data-surface="builder-edit-proposal"]');
  const proposalCopy = $('[data-surface="builder-edit-proposal-copy"]');
  const applyProposal = $<HTMLButtonElement>("[data-proposal-apply]", proposalPanel ?? undefined);
  const cancelProposal = $<HTMLButtonElement>("[data-proposal-cancel]", proposalPanel ?? undefined);
  const draftReview = $<HTMLElement>("[data-builder-draft-review]");
  const draftBrief = $<HTMLElement>("[data-builder-draft-brief]", draftReview ?? undefined);
  const draftEvidence = $<HTMLElement>("[data-builder-draft-evidence]", draftReview ?? undefined);
  const draftBlocks = $<HTMLOListElement>("[data-builder-draft-blocks]");
  const acceptDraft = $<HTMLButtonElement>("[data-draft-accept]", draftReview ?? undefined);
  const discardDraft = $<HTMLButtonElement>("[data-draft-discard]", draftReview ?? undefined);
  const confirmDraft = $<HTMLInputElement>("[data-draft-confirm]", draftReview ?? undefined);
  type Proposal = { command: BlockIntent; raw: string; model: GrainModel; manifestApi: GrainManifest; composition: PageComposition; ask: string; correction: BlockIntentCorrection | null; recovery: BlockIntentRecovery | null };
  type DraftProposal = { ask: string; composition: PageComposition; before: PageComposition; names: string[] };
  type Applying = { expected: PageComposition; description: string; timer?: ReturnType<typeof setTimeout> };
  let proposal: Proposal | null = null;
  let draftProposal: DraftProposal | null = null;
  let applying: Applying | null = null;
  // An approved edit that did not show up before the timer is not declared dead: GRAIN can still
  // apply it a moment later, and the page must own that change instead of having already told the
  // visitor it failed. This holds the expectation after `applying` stops blocking new prompts.
  let late: Applying | null = null;
  const say = (text: string, read: "command" | "refusal" | "thinking" | "reply" | "file"): void => {
    if (!saidLine) return;
    saidLine.textContent = text;
    saidLine.setAttribute("data-read", read);
    saidLine.removeAttribute("hidden");
  };
  if (askInURL) {
    say("This shared preview uses the code-owned block matcher. Build it asks the on-device model to choose registered blocks and order when it can run here.", "reply");
  }
  const clearSaid = (): void => {
    if (!saidLine) return;
    saidLine.textContent = "";
    saidLine.removeAttribute("data-read");
    saidLine.setAttribute("hidden", "");
  };

  const clearDraftProposal = (): void => {
    draftProposal = null;
    draftBlocks?.replaceChildren();
    if (confirmDraft) confirmDraft.checked = false;
    if (acceptDraft) acceptDraft.disabled = true;
    draftReview?.setAttribute("hidden", "");
  };

  const clearProposal = (): void => {
    proposal = null;
    if (proposalCopy) proposalCopy.textContent = "";
    if (proposalPanel) proposalPanel.setAttribute("hidden", "");
    clearDraftProposal();
  };

  const describeDraft = (
    composition: PageComposition,
    from: number,
    ask: string,
    planNames: readonly string[],
    copies: readonly Record<string, string>[],
    changedCopyFields: readonly string[][],
    droppedBlocks: number,
  ): void => {
    if (!draftReview || !draftBlocks || !confirmDraft || !acceptDraft || !draftEvidence) return;
    confirmDraft.checked = false;
    acceptDraft.disabled = true;
    if (draftBrief) draftBrief.textContent = ask;
    draftBlocks.replaceChildren();
    const labels: Record<string, string> = {
      "block-lede": "Intro",
      "block-card": "Card",
      "block-callout": "Callout",
      "block-stat": "Stat tile",
      "block-form": "Form",
    };
    const copyNames: Record<string, string> = {
      "block-lede": "lede",
      "block-card": "card",
      "block-callout": "callout",
      "block-stat": "stat",
    };

    const components: Record<string, string> = {
      lede: "block-lede",
      card: "block-card",
      callout: "block-callout",
      stat: "block-stat",
      form: FORM_COMPONENT,
    };
    const sourceCopyById = new Map<string, Record<string, string>>();
    const changedCopyById = new Map<string, string[]>();
    const refreshDraftEvidence = (): void => {
      const copy = Array.from(draftBlocks.querySelectorAll<HTMLTextAreaElement>("[data-draft-copy-block]"))
        .map((field) => field.value)
        .join(" ");
      const missing = briefAnchorsMissingFromDraft(ask, copy);
      const changedCount = changedCopyFields.reduce((count, fields) => count + fields.length, 0);
      const copyNotice = droppedBlocks
        ? "The model's " + droppedBlocks + " unrequested block" + (droppedBlocks === 1 ? " was" : "s were") + " removed. "
        : "";
      const fieldNotice = changedCount
        ? "The Builder composed " + changedCount + " field" + (changedCount === 1 ? "" : "s")
          + " from phrases in your brief. "
        : "";
      draftEvidence.textContent = missing.length
        ? `Brief details not found verbatim in the draft: ${missing.join(", ")}. This check does not verify other facts or claims.`
        : briefAnchors(ask).length
          ? "Detected names, quoted phrases, and numbers appear in the draft. This check does not verify facts or claims."
          : "No names, quoted phrases, or numbers were detected. Compare the draft with your brief; this check does not verify facts or claims.";
      draftEvidence.textContent = copyNotice + fieldNotice + draftEvidence.textContent;
    };
    let blockIndex = from;
    for (const [index, name] of planNames.entries()) {
      const block = composition.blocks[blockIndex];
      if (!block || block.component !== components[name]) continue;
      sourceCopyById.set(block.id, copies[index] ?? {});
      changedCopyById.set(block.id, changedCopyFields[index] ?? []);
      blockIndex++;
    }
    for (const block of composition.blocks.slice(from)) {
      const item = document.createElement("li");
      item.className = "wb-bar__draft-block";
      const heading = document.createElement("h3");
      heading.textContent = `${block.id} · ${labels[block.component] ?? "Block"}`;
      item.append(heading);

      const values = Object.entries(block.data)
        .filter((entry): entry is [string, string] => typeof entry[1] === "string"
          && blockCopyLimit(copyNames[block.component] ?? "", entry[0]) !== null);
      for (const [field, value] of values) {
        const label = document.createElement("label");
        label.className = "field wb-bar__draft-field";
        const caption = document.createElement("span");
        caption.className = "field__label";
        caption.textContent = field;
        const editor = document.createElement("textarea");
        editor.className = "field__textarea wb-bar__draft-text";
        editor.rows = 2;
        editor.value = value;
        editor.placeholder = "Add wording or leave this field blank";
        const originalValue = value;
        const limit = blockCopyLimit(copyNames[block.component] ?? "", field);
        if (limit !== null) editor.maxLength = limit;
        editor.setAttribute("data-draft-copy-block", block.id);
        editor.setAttribute("data-draft-copy-field", field);
        editor.setAttribute("aria-label", `${labels[block.component] ?? "Block"} ${field}`);
        const evidence = document.createElement("p");
        evidence.className = "muted wb-bar__draft-evidence";
        evidence.setAttribute("data-draft-copy-evidence", `${block.id}-${field}`);
        evidence.setAttribute("aria-live", "polite");
        const composedFromBrief = sourceCopyById.get(block.id)?.[field] === value;
        const changedByGrounding = changedCopyById.get(block.id)?.includes(field) ?? false;
        const refreshEvidence = (): void => {
          if (changedByGrounding && editor.value === originalValue) {
            const wordingIsVerbatim = ask.toLocaleLowerCase().includes(value.toLocaleLowerCase());
            evidence.textContent = wordingIsVerbatim
              ? "This field uses wording from your brief: “" + value + "”."
              : "The Builder composed this field from details in your brief: “" + value + "”.";
            return;
          }
          if (!composedFromBrief && editor.value === originalValue) {
            evidence.textContent = editor.value.trim()
              ? "Sample wording from the component, not written for this brief."
              : "No copy was supplied for this field. Add wording here or leave it blank.";
            return;
          }
          const outside = termsOutsideBrief(ask, editor.value);
          const prefix = composedFromBrief ? "Words absent from your brief" : "Your edits add words absent from your brief";
          evidence.textContent = outside.length
            ? `${prefix}: ${outside.slice(0, 6).join(", ")}${outside.length > 6 ? `, and ${outside.length - 6} more` : ""}. Word overlap cannot confirm a claim is true.`
            : "No new content words found. Word overlap cannot confirm a claim is true.";
        };
        refreshEvidence();
        editor.addEventListener("input", () => {
          // Editing after the check invalidates it; approval must describe the words that will
          // actually be added, not the version the visitor saw before editing.
          if (confirmDraft.checked) confirmDraft.checked = false;
          acceptDraft.disabled = !confirmDraft.checked;
          refreshEvidence();
          refreshDraftEvidence();
        });
        label.append(caption, editor);
        item.append(label, evidence);
      }

      if (block.component === "block-form") {
        const form = block.data as Record<string, unknown>;
        for (const key of ["fields", "choices", "messages", "checks"] as const) {
          const entries = form[key];
          if (!Array.isArray(entries) || entries.length === 0) continue;
          const line = document.createElement("p");
          const names = entries.map((entry) => entry && typeof entry === "object" && "label" in entry
            ? String(entry.label)
            : "").filter(Boolean);
          line.textContent = `${key}: ${names.join(", ") || `${entries.length} configured`}`;
          item.append(line);
        }
      }

      draftBlocks.append(item);
    }
    refreshDraftEvidence();
    draftReview.removeAttribute("hidden");
  };

  confirmDraft?.addEventListener("change", () => {
    if (acceptDraft) acceptDraft.disabled = !confirmDraft.checked;
  });

  /** An edit, from the sentence to the op. The model chooses; nothing it says is trusted.
   *
   *  The order matters and every step of it is somebody else's code. grain harvests the manifest
   *  from the live DOM, so the model is told which blocks are here and which verbs each one accepts,
   *  read off the page rather than off this module's state. grain builds the prompt. The desk runs
   *  the model. grain parses whatever came back and validates it against that same manifest.
   *  block-reasoner.ts narrows the survivors to the three verbs that edit a page and checks their
   *  closed word lists, which validation does not. Only then does an Intent go out the one door.
   *
   *  What is NOT here is a fallback. If the model cannot run, this says so and stops. */
  async function runEdit(ask: string): Promise<void> {
    clearProposal();
    const compositionAtAsk = state;
    const desk = deskModel();
    if (document.body.dataset.deskMode === "browse") {
      say("Local AI is off here. Use the block controls to edit the page.", "refusal");
      return;
    }
    if (!desk) {
      say("The desk cannot run here, so there is nothing to read your sentence. The rail's own controls still work.", "refusal");
      return;
    }
    const door = grainDoor();
    if (!door || !door.online()) {
      // Applying the op locally would look identical on screen and would be a demo of the rail
      // wearing a prompt bar, which is not what this page claims.
      say("The door is not up, so a block verb has nowhere to go. The rail's own controls still work.", "refusal");
      return;
    }

    say("Reading the page…", "thinking");
    const [grainModel, grainManifest] = await loadGrain();
    const manifest = grainManifest.domManifest(document);
    const prompt = grainModel.buildReasonerPrompt(
      grainManifest.manifestToText(blockEditManifest(manifest)),
      blockMessage(ask, state.blocks),
    );

    // Bounded, because this is the exact line the page used to hang on. See completeWithin for the
    // measured failure: a repetition loop that never closes its own JSON object and never returns.
    const raw = await completeWithin(desk, prompt, undefined, blockEditSchema(blockEditManifest(manifest)));
    if (raw === null) {
      say("The desk could not run the model here, so it did not guess. The rail's own controls still work.", "refusal");
      return;
    }

    if (state !== compositionAtAsk) {
      say("The page changed while the desk was reading it. Nothing was applied; ask again against the current page.", "refusal");
      return;
    }

    const read = readModelMove(raw, manifest, grainModel);
    if (read.kind === "refusal") {
      console.info("[builder] refused the desk's move:", read.because, raw);
    }
    if (read.kind === "command" && isBlockEditQuestion(ask)) {
      say("That is a question about an edit, so I left the page unchanged.", "reply");
      return;
    }
    // A malformed model answer can still be recovered as a review-only proposal when the visitor's
    // own request names one supported operation and one live target. The model never supplies the
    // recovered command, and the same manifest check and approval gate still apply below.
    const recovery = read.kind === "reply" || read.kind === "refusal"
      ? blockIntentRecovery(ask, state.blocks, read.said)
      : null;
    if (read.kind === "refusal" && !recovery) { say(read.said, "refusal"); return; }
    if (read.kind === "reply" && !recovery) { say(read.said, "reply"); return; }

    const correction = read.kind === "command"
      ? blockIntentCorrection(ask, state.blocks, read.command)
      : null;
    const targetMismatch = read.kind === "command" && !correction
      ? blockTargetMismatch(ask, state.blocks, read.command.surface)
      : null;
    if (targetMismatch) {
      say(targetMismatch, "refusal");
      return;
    }

    const command = recovery?.command ?? correction?.command ?? (read.kind === "command" ? read.command : null);
    if (!command) {
      say(read.kind === "reply" ? read.said : "The model did not propose an edit. Nothing changed.", "refusal");
      return;
    }
    if ((correction || recovery) && !manifest.targets.some((target) =>
      target.id === command.surface && target.accepts.includes(command.action),
    )) {
      const requestedId = correction?.requestedId ?? recovery?.requestedId;
      say(`The request identifies ${requestedId}, but that block cannot take this edit. Nothing changed.`, "refusal");
      return;
    }

    if (!proposalPanel || !proposalCopy || !applyProposal || !cancelProposal) {
      say("The desk found an edit, but the review controls are missing. Nothing changed.", "refusal");
      return;
    }

    proposal = { command, raw, model: grainModel, manifestApi: grainManifest, composition: compositionAtAsk, ask, correction, recovery };
    const label = intentLabel(command);
    proposalCopy.textContent = recovery
      ? `The local model did not return a usable edit: ${recovery.modelReply.slice(0, 180)} Your request clearly states ${label} on ${recovery.requestedLabel} (${recovery.requestedId}). This proposal comes from your explicit request. Review it before applying.`
      : correction
      ? `The model proposed ${intentLabel(correction.proposed)} for ${correction.proposedLabel} (${correction.proposedId}). Your request clearly identifies ${intentLabel(command)} on ${correction.requestedLabel} (${correction.requestedId}). Review the corrected proposal before applying.`
      : `Proposed edit: ${label}. Check the block ID and change before applying.`;
    proposalPanel.removeAttribute("hidden");
    say(recovery
      ? `The local model did not return a usable edit. Review the explicit request-based proposal: ${label}.`
      : correction
      ? `The model proposed ${intentLabel(correction.proposed)}; your request identifies ${correction.requestedLabel} (${correction.requestedId}). Review the corrected edit: ${label}.`
      : `Review this edit: ${label}.`, "thinking");
  }

  cancelProposal?.addEventListener("click", () => {
    if (!proposal) return;
    clearProposal();
    say("Canceled. The page did not change.", "reply");
  });

  applyProposal?.addEventListener("click", () => {
    const waiting = proposal;
    if (!waiting) return;
    if (state !== waiting.composition) {
      clearProposal();
      say("The page changed before you approved that edit. Nothing changed; ask again.", "refusal");
      return;
    }
    const door = grainDoor();
    if (!door || !door.online()) {
      clearProposal();
      say("The door is not up, so the approved edit could not reach GRAIN. Nothing changed.", "refusal");
      return;
    }
    const manifest = waiting.manifestApi.domManifest(document);
    const checked = readModelMove(waiting.raw, manifest, waiting.model);
    const checkedCorrection = checked.kind === "command"
      ? blockIntentCorrection(waiting.ask, state.blocks, checked.command)
      : null;
    const checkedRecovery = (checked.kind === "reply" || checked.kind === "refusal") && waiting.recovery
      ? blockIntentRecovery(waiting.ask, state.blocks, checked.said)
      : null;
    const checkedCommand = checkedRecovery?.command ?? checkedCorrection?.command ??
      (checked.kind === "command" ? checked.command : null);
    if (!checkedCommand || Boolean(checkedRecovery) !== Boolean(waiting.recovery) || checkedCommand.action !== waiting.command.action ||
        checkedCommand.surface !== waiting.command.surface ||
        JSON.stringify(checkedCommand.payload) !== JSON.stringify(waiting.command.payload)) {
      clearProposal();
      say(checked.kind === "refusal" || checked.kind === "reply"
        ? checked.said
        : "The proposal no longer matches the current page. Nothing changed; ask again.", "refusal");
      return;
    }
    const expected = expectedAfterIntent(state, checkedCommand);
    if (!expected || sameShape(state, expected)) {
      clearProposal();
      say("That edit would leave the page as it is, so nothing changed.", "reply");
      return;
    }

    clearProposal();
    late = null;
    say("Applying the approved edit through GRAIN…", "thinking");
    const applyingEdit: Applying = {
      expected,
      description: intentLabel(checkedCommand),
      timer: setTimeout(() => {
        if (applying !== applyingEdit) return;
        applying = null;
        applyingEdit.timer = undefined;
        late = applyingEdit;
        // The grace window is bounded: after it, an unrelated change must not be read as this edit.
        setTimeout(() => { if (late === applyingEdit) late = null; }, 10_000);
        say("GRAIN has not changed the canvas yet. If the approved edit lands late, the page will say so.", "refusal");
      }, 1800),
    };
    applying = applyingEdit;
    try {
      door.submit(checkedCommand.action, checkedCommand.surface, checkedCommand.payload);
    } catch (error) {
      clearTimeout(applyingEdit.timer);
      applying = null;
      console.error("[builder] approved edit could not reach the door", error);
      say("The approved edit could not reach GRAIN. The page did not change.", "refusal");
    }
  });

  // A prompt is ROUTED before it is read, and the router runs on nothing.
  //
  // Over a page that already holds blocks, a prompt may be an EDIT of it: "drop the second card" is
  // a sentence the matcher can do nothing with, because adding is the only thing it knows how to do.
  // looksLikeAnEdit answers that one question by grammar, which is why it needs no model and no word
  // list: you edit "the card" and you ask for "a card". Everything it routes to an edit goes to the
  // model; everything else still ADDS, which is the whole difference from the form demo and the part
  // that has to keep working on a machine that cannot run a model at all.
  //
  // Intercepted rather than left to the plain GET, because a round trip would throw the composition
  // away and, on a static host, would come back to the same frozen file.
  /** Land a composition and tell the address about it. Shared by both build paths so the model
   *  route can never drift from the word-list route on the parts that are not about choosing. */
  const landBuild = (next: typeof state, ask: string, before: number): void => {
    state = next;
    pageAsk = ask;
    repaint(viewOf(state, ask, state.blocks.length - before));
    // The URL keeps carrying the LATEST prompt, so an example link and a shared address still work.
    // The composition does not go in it: a whole page of blocks grows past what a link can carry.
    // The honest consequence, said on the page as well as here, is that reloading rebuilds from
    // that last prompt alone rather than from everything you added. An EDIT never touches the
    // address, because the address names what produced the page rather than what was done to it.
    history.replaceState(null, "", `${location.pathname}?ask=${encodeURIComponent(ask)}`);
  };

  /** Compose by word list, which is the floor rather than a fallback. See the header of
   *  block-composer.ts for why the build path is allowed a floor where the edit path is not. */
  const buildByWordList = (ask: string): void => {
    const before = state.blocks.length;
    remember(state);
    landBuild(addFromWords(state, ask), ask, before);
  };

  /** A build, read by the model.
   *
   *  This is the answer to the oldest complaint about this page: that a demo arguing about building
   *  with AI reached every decision about what to build without one. The word list could match a
   *  sentence and could never read it, which showed up most plainly in counting, since "two cards"
   *  produced exactly one card however many times you asked.
   *
   *  What the model decides is WHICH blocks and in WHAT ORDER, from the closed set of names it is
   *  handed in the prompt. Code fills text only from the visitor's supplied phrases, and the visitor
   *  can review or edit those fields before adding the blocks. Code checks every name, strips control
   *  characters, and limits each value. What the page declines still comes from `refusalsFor`, which reads the
   *  sentence on both paths.
   *
   *  It says WHICH path composed the page, every time, and that line is not decoration. A page that
   *  quietly fell back to the word list while the drawer next to it claims the model chose would be
   *  the exact failure this page was built to argue against. */
  async function runBuild(ask: string): Promise<void> {
    const beforeComposition = state;
    const desk = deskModel();
    if (document.body.dataset.deskMode === "browse") {
      buildByWordList(ask);
      say("Composed from the words in your brief. This used no AI model.", "reply");
      return;
    }
    if (!desk) {
      buildByWordList(ask);
      say("Composed from the words in that sentence. The desk cannot run here, so nothing read it.", "reply");
      return;
    }

    say("Reading that…", "thinking");
    const raw = await completeWithin(desk, composeMessage(ask), undefined, blockPlanSchema());
    if (state !== beforeComposition) {
      say("The page changed while the desk was reading your brief. Nothing was added; review the page and try again.", "refusal");
      return;
    }
    if (raw === null) {
      buildByWordList(ask);
      say("The desk did not return a draft. I composed the page from the words in your sentence instead.", "reply");
      return;
    }

    const plan = readModelPlan(raw);
    if (plan.kind === "unusable") {
      console.info("[builder] the desk's plan was unusable:", plan.because, raw);
      buildByWordList(ask);
      say("Composed from the words in that sentence. The desk answered with nothing this set can build.", "reply");
      return;
    }

    if (plan.dropped.length) console.info("[builder] dropped names outside the set:", plan.dropped);
    // The model only chooses registered structure. Copy is composed from positive source phrases
    // below; raw model prose is deliberately ignored rather than treated as visitor-facing content.
    const reconciled = reconcileBuildPlan(ask, plan.names, []);
    const copies = reconciled.copies.map((result) => result.copy);
    const changedCopyFields = reconciled.copies.map((result) => result.changedFields);
    const candidate = addFromPlan(state, reconciled.names, ask, plan.span, copies, true);
    const added = candidate.blocks.length - state.blocks.length;
    if (added === 0) {
      say(`The desk read that as ${inWords(plan.names)}, and nothing in it had content to build from.`, "reply");
      return;
    }
    if (!draftReview || !draftBlocks || !acceptDraft || !discardDraft || !confirmDraft || !draftEvidence) {
      say("The desk found a page draft, but its review controls are missing. Nothing was added.", "refusal");
      return;
    }
    draftProposal = { ask, composition: candidate, before: state, names: reconciled.names };
    describeDraft(
      candidate, state.blocks.length, ask, reconciled.names, copies, changedCopyFields, reconciled.droppedBlocks,
    );
    // The model's structure and text are proposed content. The canvas and its composition stay
    // unchanged until the visitor has read the draft and chooses to add it.
    say(`The Builder prepared ${inWords(reconciled.names)} from the desk's plan. Review the blocks and wording before adding them.`, "thinking");
  }

  acceptDraft?.addEventListener("click", () => {
    const waiting = draftProposal;
    if (!waiting) return;
    if (!confirmDraft?.checked) {
      say("Check the draft against your brief before adding it to the page.", "refusal");
      return;
    }
    if (state !== waiting.before) {
      clearDraftProposal();
      say("The page changed before you accepted the draft. Nothing was added; build against the current page.", "refusal");
      return;
    }
    const before = state.blocks.length;
    const reviewedData = new Map<string, Record<string, string>>();
    draftBlocks?.querySelectorAll<HTMLTextAreaElement>("[data-draft-copy-block][data-draft-copy-field]")
      .forEach((editor) => {
        const id = editor.getAttribute("data-draft-copy-block");
        const field = editor.getAttribute("data-draft-copy-field");
        if (!id || !field) return;
        const values = reviewedData.get(id) ?? {};
        values[field] = editor.value;
        reviewedData.set(id, values);
      });
    const editableNames: Record<string, string> = {
      "block-lede": "lede",
      "block-card": "card",
      "block-callout": "callout",
      "block-stat": "stat",
    };
    const reviewedComposition: PageComposition = {
      ...waiting.composition,
      blocks: waiting.composition.blocks.map((block) => {
        const edits = reviewedData.get(block.id);
        const name = editableNames[block.component];
        if (!edits || !name) return block;
        const data = { ...block.data };
        for (const [field, value] of Object.entries(edits)) {
          data[field] = sanitizeBlockCopy(name, { [field]: value })[field] ?? "";
        }
        return { ...block, data };
      }),
    };
    clearDraftProposal();
    remember(state);
    landBuild(reviewedComposition, waiting.ask, before);
    say(`Added ${inWords(waiting.names)} after your review. Check generated claims before export.`, "command");
  });

  discardDraft?.addEventListener("click", () => {
    if (!draftProposal) return;
    clearDraftProposal();
    say("Draft discarded. The page did not change.", "reply");
  });

  composer.addEventListener("submit", (e) => {
    const box = $<HTMLTextAreaElement>("textarea", composer);
    const ask = box?.value.trim() ?? "";
    if (!ask) return;
    e.preventDefault();
    if (applying) {
      say("The approved edit is still being applied. Wait for its result before sending another prompt.", "thinking");
      return;
    }
    clearProposal();

    if (looksLikeAnEdit(ask, state.blocks.length)) {
      if (isCopyEditRequest(ask)) {
        say("This builder cannot revise block copy yet, so nothing changed. Use the block controls to move, resize, or remove a block.", "refusal");
        return;
      }
      void runEdit(ask).catch((err) => {
        console.error("[builder] the edit path failed", err);
        say("Something went wrong reading that. The rail's own controls still work.", "refusal");
      });
      return;
    }

    clearSaid();
    void runBuild(ask).catch((err) => {
      console.error("[builder] the build path failed", err);
      buildByWordList(ask);
      say("Composed from the words in that sentence. Something went wrong reading it.", "reply");
    });
  });

  // THE HANDSHAKE, and it is what makes an AI-driven block edit real rather than cosmetic.
  //
  // The AI never calls this module. It raises an Intent, grain's reasoner answers with a render op,
  // and grain's dispatcher applies that op to the addressed cell. So the DOM changes underneath us,
  // and without this the page would keep composing against a block the AI had already removed and
  // paint it straight back on the next prompt: a delete that lands, reports success and undoes
  // itself, which is exactly the class of silent lie the tick box verb was invented to close.
  //
  // A MutationObserver rather than the `change` event the span and move ops fire, because the third
  // verb does not fire one: block.remove rides the generic `remove` op, which deletes the element
  // and announces nothing. One watcher that sees all three beats two mechanisms and a gap.
  const watcher = new MutationObserver(() => {
    const next = readComposition(canvas, state);
    if (sameShape(state, next)) return;          // an attribute we do not read changed; nothing to do
    if (draftProposal) {
      clearDraftProposal();
      say("The page changed while the draft was waiting. The draft was discarded; review the current page.", "refusal");
    }
    if (proposal) {
      clearProposal();
      say("The page changed while the edit was waiting for approval. Ask again against the current page.", "refusal");
    }
    if (applying) {
      clearTimeout(applying.timer);
      const applied = sameShape(next, applying.expected);
      const description = applying.description;
      applying = null;
      say(applied
        ? `Applied: ${description}.`
        : "The canvas changed, but it does not match the approved edit. Check the page and use Undo if needed.",
      applied ? "command" : "refusal");
    } else if (late) {
      const applied = sameShape(next, late.expected);
      const description = late.description;
      late = null;
      say(applied
        ? `Applied: ${description}. The change landed after the wait.`
        : "The canvas changed after the approved edit timed out, but it does not match that edit. Check the page and use Undo if needed.",
      applied ? "command" : "refusal");
    }
    // Recorded BEFORE the new shape is adopted, so what goes on the stack is the page as it stood
    // before the desk touched it, with every block's data still on it. This is the branch undo
    // exists for: a press is a thing you meant, and this is a thing a model did.
    remember(state);
    state = next;
    // The chrome only. The canvas is already right, and rebuilding it would throw away the AI ink
    // the dispatcher just put on the cell it touched.
    repaintChrome(board, rail, library, viewOf(state, pageAsk, null));
  });
  // `subtree: true` is load-bearing rather than cautious: a span op sets the attribute on a CELL,
  // and an attributeFilter without a subtree only ever watches the canvas element's own attributes.
  // Without it the remove and move ops were noticed and the span op silently was not, which is a
  // worse failure than none of them working, because two out of three looks like it works.
  watcher.observe(canvas, { childList: true, subtree: true, attributes: true, attributeFilter: [SPAN_ATTR] });

  /** Paint, then DRAIN the watcher's queue. Our own paint is not news, and draining is how that is
   *  said rather than with a flag: a MutationObserver callback runs in a microtask, so a flag set
   *  and cleared around a synchronous paint would already be false by the time the callback read
   *  it. `takeRecords` empties the queue in the same tick, so the callback never sees a mutation
   *  this module made. */
  const repaint = (view: BuilderView): void => {
    paint(board, canvas, rail, library, view);
    watcher.takeRecords();
  };

  /** Put the last composition back, whatever produced the change.
   *
   *  A FULL repaint rather than the chrome-only one the handshake uses, because this is the one case
   *  where the canvas is wrong and this module is right: the DOM holds the page after the change and
   *  the stack holds the page before it, so the canvas has to be rebuilt from the composition. The
   *  AI ink the dispatcher put on a cell goes with it, which is correct. The change it marked is the
   *  change being undone.
   *
   *  Undo is not itself undoable. A redo would need a second stack and a rule for what happens when
   *  you compose after undoing, and neither is worth the surface on a page whose point is elsewhere.
   *  Nothing here pretends otherwise: the button disappears when the stack is empty. */
  undoButton?.addEventListener("click", () => {
    if (applying) return;
    const previous = undoStack.pop();
    showUndo();
    if (!previous) return;
    const canceledProposal = proposal !== null || draftProposal !== null;
    clearProposal();
    state = previous;
    repaint(viewOf(state, pageAsk, null));
    say(canceledProposal ? "Put back. The pending suggestion was canceled." : "Put back.", "command");
  });
  showUndo();

  // Collapsing the rail. A workbench whose tool panel cannot get out of the way charges a permanent
  // 20rem tax on the thing you are actually looking at. The attribute lands on the workbench rather
  // than the rail because collapsing is a layout change and the grid owns layout, which is the same
  // shape the shell's own aside and console toggles use.
  //
  // Remembered for the session, not forever: this is a preference someone expressed by pressing a
  // button, so it should survive a rebuild of the page and not outlive the visit. sessionStorage is
  // exactly that, and it is wrapped because a browser with storage denied must still toggle.
  const RAIL_KEY = "portfolio.builder.rail-collapsed";
  const workbench = board.querySelector(".wb");
  const railToggle = $<HTMLButtonElement>("[data-rail-toggle]", board);
  if (workbench && railToggle) {
    const setCollapsed = (on: boolean): void => {
      workbench.setAttribute("data-rail-collapsed", String(on));
      railToggle.setAttribute("aria-expanded", String(!on));
      railToggle.textContent = on ? "\u25B8" : "\u25C2";     // ▸ closed, ◂ open: the arrow points where a press goes
      railToggle.title = on ? "Show the block list" : "Collapse the block list";
    };
    try { if (sessionStorage.getItem(RAIL_KEY) === "1") setCollapsed(true); } catch { /* storage denied */ }
    railToggle.addEventListener("click", () => {
      const next = workbench.getAttribute("data-rail-collapsed") !== "true";
      setCollapsed(next);
      try { sessionStorage.setItem(RAIL_KEY, next ? "1" : "0"); } catch { /* storage denied */ }
    });
  }

  // The rail's buttons, through ONE delegated listener on the rail itself rather than one per
  // button. The rows are replaced on every repaint, so a listener bound to a button would be bound
  // to a node that no longer exists by the time you pressed the next one, and rebinding after each
  // paint is a bookkeeping job with nothing to gain. The row carries the block id, the button
  // carries the op, and neither needs registering.
  rail.addEventListener("click", (e) => {
    const button = (e.target as Element | null)?.closest("[data-op]");
    const id = button?.closest("[data-block]")?.getAttribute("data-block");
    const op = button?.getAttribute("data-op");
    if (!op || !id) return;
    if (applying) return;
    const next = applyOp(state, op, id);
    // A press that changes nothing repaints nothing: pressing the span a block already has, or the
    // up arrow on the first row, is a no-op rather than a flicker. It also records nothing, so undo
    // never has to be pressed twice to get past a press that did not move anything.
    //
    // Compared by SHAPE and not by identity, which is a correction. setSpan and moveBlock both build
    // a new composition unconditionally, clamping rather than refusing, so an identity check only
    // ever caught the id-not-found case and the comment above was describing an intent rather than
    // the code. Harmless while it only cost a repaint; not harmless once a no-op press could put a
    // step on the undo stack that undoes nothing a visitor can see.
    if (sameShape(state, next)) return;
    const canceledProposal = proposal !== null || draftProposal !== null;
    clearProposal();
    remember(state);
    state = next;
    repaint(viewOf(state, pageAsk, null));
    if (canceledProposal) say("The page changed. The pending suggestion was canceled.", "reply");
  });

  // Example prompts live beside the rail rows but do not submit themselves. A visitor can inspect
  // the exact text, then choose Build it to send it through the same local model and review path.
  rail.parentElement?.addEventListener("click", (e) => {
    const button = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-builder-prompt]");
    const prompt = button?.getAttribute("data-builder-prompt");
    const box = $<HTMLTextAreaElement>("textarea", composer);
    if (prompt === null || prompt === undefined || !box) return;
    box.value = prompt;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.focus();
  });

  // -------------------------------------------------------------------------------------------
  // Take it away: three files off the one composition, and the one that comes back
  // -------------------------------------------------------------------------------------------
  // All of it runs here rather than on a server, for the reason the rest of this file exists: the
  // site this page lives on has none. A composition is client state, so the only place that can
  // turn it into a file is the browser holding it.

  /** The byline, read off the template server.ts parked in the page. Read rather than written,
   *  because grain's madeWith() owns the wording and a copy of the line in this file would be the
   *  drift the whole arrangement exists to prevent. Null means the page did not carry it, and the
   *  answer to that is to refuse the export: a page that quietly went out unsigned is worse than
   *  one that did not go out. */
  const byline: Byline | null = bylineFrom($<HTMLTemplateElement>("template.builder-byline")?.innerHTML);

  /** Every block on the canvas as markup, read off the DOM, which is the same authority the AI
   *  handshake reads: the canvas is what is on the page, and an export is a picture of that rather
   *  than of what this module thinks is there. The cell wrapper is deliberately NOT handed over.
   *  builder-export.ts writes it, and a wrapper written on both sides is a wrapper that drifts. */
  const blocksForExport = (): ExportBlock[] => {
    const out: ExportBlock[] = [];
    for (const cell of canvas.children) {
      const span = cell.getAttribute(SPAN_ATTR);
      const inner = cell.firstElementChild;
      if (isSpan(span) && inner) out.push({ span, html: inner.outerHTML });
    }
    return out;
  };

  /** Hand a file over. An object URL and a synthetic click, because a static host has nothing to
   *  post to and nothing to ask for a file back: the download is the browser's own, and the bytes
   *  never leave the machine. The anchor joins the document before the press and leaves after,
   *  since a detached anchor does not download everywhere. */
  const handOver = (file: ExportFile): void => {
    const url = URL.createObjectURL(new Blob([file.body], { type: `${file.type};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    a.style.display = "none";
    document.body.append(a);
    a.click();
    a.remove();
    // Deferred, not immediate: the revoke races the download in more than one browser, and a
    // revoked URL is a download that silently produces nothing.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const take = $(".wb__take", board);
  const filePicker = $<HTMLInputElement>(".wb__take-file", board);

  take?.addEventListener("click", (e) => {
    const button = (e.target as Element | null)?.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-import")) { filePicker?.click(); return; }

    // P5. Preview hands the CANVAS over rather than the composition, because the preview route
    // would otherwise need the hidden template library and a second copy of the paint loop to
    // render one. The cells are already rendered here and are already read for the Tags export, so
    // the handover is the markup, and the preview shows what was on the canvas because it is what
    // was on the canvas.
    //
    // The address still carries the prompt, so the new tab is a page in its own right and works if
    // the storage write fails or the visitor shares the link. What it cannot carry is an edit made
    // after composing, which is exactly the gap the handover fills and exactly what the preview
    // page says out loud.
    if (button.hasAttribute("data-preview")) {
      const handover: PreviewHandover = { cells: [...canvas.children].map((cell) => cell.outerHTML), at: Date.now() };
      // Local rather than session storage, and builder-export.ts carries the measurement behind that:
      // a tab opened with noopener does not inherit session storage, so the preview came up showing
      // the prompt's page where the canvas held an edited one. The reader deletes this before it
      // renders and refuses it once it is stale.
      const token = crypto.randomUUID();
      const key = `${PREVIEW_HANDOVER_KEY}:${token}`;
      try {
        localStorage.setItem(key, JSON.stringify(handover));
        window.setTimeout(() => {
          try { localStorage.removeItem(key); } catch { /* storage became unavailable */ }
        }, PREVIEW_HANDOVER_TTL);
      } catch { /* storage denied: the ask in the address still composes one */ }
      window.open(`/grain/builder/preview?ask=${encodeURIComponent(pageAsk)}#handover=${token}`, "_blank", "noopener");
      return;
    }

    const which = button.getAttribute("data-export");
    if (!which) return;
    if (!byline) {
      say("This page is not carrying the GRAIN byline, so there is nothing to sign an export with.", "refusal");
      return;
    }
    const blocks = blocksForExport();
    const file = which === "json" ? exportJson(state, byline)
      : which === "page" ? exportPage(blocks, byline, location.origin)
      : which === "tags" ? exportTags(blocks, byline)
      : null;
    if (!file) return;
    handOver(file);
    say(`${file.name}, ${state.blocks.length} ${state.blocks.length === 1 ? "block" : "blocks"}, signed ${byline.text}.`, "file");
  });

  // Reading one back in. The same validation the matcher uses, which is what makes a hand-edited
  // file degrade to a named refusal rather than to a broken page: fromDocument keeps every block
  // this build can render and refuses the rest BY NAME.
  //
  // An import REPLACES the canvas, which is the opposite of what a prompt does, so the button says
  // Open. And an import that yields no blocks at all replaces nothing: opening the wrong file is a
  // mistake anyone makes, and a builder that answers it by emptying the page you spent ten minutes
  // on has turned a misclick into lost work.
  // An arrow rather than a declaration, and not by taste: a function declaration does not keep the
  // narrowing the guard at the top of boot() already did, so `composer` reads as possibly null
  // inside one and the reference below stops type-checking.
  const openFile = async (chosen: File): Promise<void> => {
    if (applying) {
      say("The approved edit is still being applied. Wait for its result before opening a file.", "thinking");
      return;
    }
    clearProposal();
    let parsed: unknown;
    try {
      parsed = JSON.parse(await chosen.text());
    } catch {
      say(`${chosen.name} is not JSON, so there was nothing to read. The page is as you left it.`, "refusal");
      return;
    }
    const opened = fromDocument(parsed, BLOCK_COMPONENTS);
    if (opened.blocks.length === 0) {
      const named = opened.refusals.map((r) => r.token).join(", ") || "nothing at all";
      say(`Nothing in ${chosen.name} this build can render: ${named}. The page is as you left it.`, "refusal");
      return;
    }
    remember(state);
    state = opened;
    // The prompt that produced the page did not produce THIS page, so it stops being echoed and
    // stops riding in the address. A shared link that claimed to rebuild an imported file would
    // rebuild whatever the old prompt matched instead, which is a link that lies quietly.
    pageAsk = "";
    const box = $<HTMLTextAreaElement>("textarea", composer);
    if (box) box.value = "";
    repaint(viewOf(state, "", null));
    history.replaceState(null, "", location.pathname);
    const refused = opened.refusals.length;
    say(`${chosen.name}: ${state.blocks.length} ${state.blocks.length === 1 ? "block" : "blocks"} opened`
      + `${refused ? `, ${refused} refused by name under Can't build` : ""}.`, "file");
  };

  filePicker?.addEventListener("change", () => {
    const chosen = filePicker.files?.[0];
    // Cleared here rather than after reading, so choosing the same file twice fires a change both
    // times. Without it a second Open on the same path is silently nothing happening.
    filePicker.value = "";
    if (!chosen) return;
    void openFile(chosen).catch((err: unknown) => {
      console.error("[builder] the file could not be read", err);
      say(`${chosen.name} could not be read. The page is as you left it.`, "refusal");
    });
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
