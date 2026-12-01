// src/ai/builder-edit-state.ts — the builder's four pending slots, and every decision that moves
// between them. Pure: no DOM, no window, no timers, no model. The canvas owns the page, the panels,
// the visitor-facing `say()` line, the door and the two timeouts; this module only says what happened
// and what should be said or performed, so the same transitions can be tested without a browser.
//
// WHY IT EXISTS. `builder-canvas.ts` grew around an approved edit that is proposed, reviewed, sent
// through GRAIN, and then confirmed by the DOM it changed, not by the call it made. Those steps used
// to be four loose `let`s beside the DOM code, and the audit of 2026-12-01 found the failure that
// arrangement invites: an approved edit that landed after the wait was reported as a failure that
// could still happen. The four slots are the whole of that risk, so they live here where a change to
// the ordering is a diff in one file with tests under it rather than a change in the middle of a
// 1,300-line DOM module.
//
// THE FOUR SLOTS.
//
// - `proposal`: an edit the model proposed and the visitor has not approved. A canvas change cancels
//   it, because the sentence was read against a page that no longer exists.
// - `draft`: a whole-page build waiting for review. It carries the composition it would add and the
//   one it was built on, so accepting against a different page is refused rather than guessed at.
// - `applying`: an approved edit the door has been asked to apply. It blocks another prompt, because
//   a second edit composed against a half-applied first one is the race the handshake exists to close.
// - `late`: an applying edit that did not show up in time. It is NOT a failure: GRAIN can still
//   apply it a moment later, and the page must own that change instead of having already told the
//   visitor it failed. The grace window is bounded, so after it an unrelated change is never read as
//   this edit.
//
// AN EDIT SETTLES ON THE ACTUAL OUTCOME. The handshake compares the new canvas SHAPE against the
// expectation the approved verb should have produced. Matching means applied, whether that happened
// inside the wait or after it. Not matching means the canvas changed for some other reason, and the
// page says that instead of claiming a success it cannot see.
//
// THE MODULE RETURNS EFFECTS. `say()` writes to a DOM element, the panels are DOM, the door is a
// global and the two timeouts are timers. None of that belongs in a pure module, and none of it is
// worth mocking: the caller performs an effect and the transition stays a value-to-value function.
import { moveBlock, removeBlock, setSpan, type PageComposition } from "./composition.ts";
import { isSpan } from "./block-set.ts";
import {
  inWords, type BlockIntent, type BlockIntentCorrection, type BlockIntentRecovery,
} from "./block-reasoner.ts";

/** How the page's one status line is read. Mirrors the canvas's `data-read` values. */
export type SayRead = "command" | "refusal" | "thinking" | "reply" | "file";

/** An edit waiting for approval.
 *
 *  `handles` is the caller's grain pair (the model and the manifest API), kept opaque so this module
 *  never imports grain. The canvas reads it back at approval time to re-validate the move against
 *  the live manifest, and this module never looks inside it.
 *
 *  `composition` is the page the sentence was read against. Approval requires the page to still be
 *  this exact value; anything else means the visitor approved an edit of a page that is gone. */
export interface EditProposal<Handles = unknown> {
  command: BlockIntent;
  raw: string;
  handles: Handles;
  composition: PageComposition;
  ask: string;
  correction: BlockIntentCorrection | null;
  recovery: BlockIntentRecovery | null;
}

/** A whole-page build waiting for review. `before` is the page the draft was built on. */
export interface DraftProposal {
  ask: string;
  composition: PageComposition;
  before: PageComposition;
  names: string[];
}

/** An approved edit in flight, or its late window. The timer handle stays with the canvas. */
export interface Applying {
  expected: PageComposition;
  description: string;
}

export interface EditState<Handles = unknown> {
  proposal: EditProposal<Handles> | null;
  draft: DraftProposal | null;
  applying: Applying | null;
  late: Applying | null;
}

export const emptyEditState = <Handles = unknown>(): EditState<Handles> =>
  ({ proposal: null, draft: null, applying: null, late: null });

/** The re-read of a proposal, resolved by the canvas because it needs the live DOM and the model.
 *  The reducer compares this against the stored proposal instead of trusting either side alone. */
export type ReReadCommand =
  | { kind: "command"; command: BlockIntent; recoveryPresent: boolean }
  | { kind: "reply"; said: string }
  | { kind: "refusal"; said: string };

export type EditEffect =
  | { type: "say"; text: string; read: SayRead }
  /** Set the proposal panel's copy and reveal it. */
  | { type: "proposal-shown"; copy: string }
  /** Clear the proposal panel, its copy and the draft review, which it owns. */
  | { type: "proposal-cleared" }
  /** Clear the draft review only. */
  | { type: "draft-cleared" }
  | { type: "applying-started"; ms: number }
  | { type: "applying-timer-cleared" }
  | { type: "late-started"; ms: number }
  | { type: "submit-edit"; command: BlockIntent };

export type EditEvent<Handles = unknown> =
  | { type: "edit-proposed"; proposal: EditProposal<Handles> }
  | { type: "draft-proposed"; draft: DraftProposal }
  | { type: "proposal-canceled" }
  /** The visitor approved the edit. The caller has resolved the door state and re-read the move. */
  | { type: "apply-edit"; current: PageComposition; doorUp: boolean; reRead: ReReadCommand }
  /** The door threw while submitting. The caller logs the error; this drops the pending edit. */
  | { type: "apply-failed" }
  /** The 1.8 second wait expired. `token` is the applying slot the timer was opened for. */
  | { type: "apply-timed-out"; token: Applying }
  /** The bounded late grace window expired. `token` is the late slot the timer was opened for. */
  | { type: "late-expired"; token: Applying }
  | { type: "canvas-changed"; next: PageComposition }
  | { type: "accept-draft"; current: PageComposition }
  | { type: "draft-discarded" }
  /** Clear both pending slots without saying anything. Used before a new prompt, an undo, a rail
   *  op, an import and at the start of an edit read; each caller supplies its own line, if any. */
  | { type: "clear-pending" };

export interface Transition<Handles = unknown> {
  state: EditState<Handles>;
  effects: EditEffect[];
}

const say = (text: string, read: SayRead): EditEffect => ({ type: "say", text, read });

/** How long the page waits for GRAIN before saying the edit has not landed yet. */
export const APPLY_WAIT_MS = 1800;
/** How long a timed-out edit stays eligible to be recognised when it lands. */
export const LATE_WINDOW_MS = 10_000;

/** Whether two compositions differ in anything the canvas can show. Cheap and total: ids in order,
 *  plus each span. Data cannot change under us, because no verb changes it. */
export const sameShape = (a: PageComposition, b: PageComposition): boolean =>
  a.blocks.length === b.blocks.length &&
  a.blocks.every((x, i) => x.id === b.blocks[i]!.id && x.span === b.blocks[i]!.span);

/** The composition an approved GRAIN operation should leave behind. This predicts the result for
 *  verification only; the live edit still travels through GRAIN's dispatcher. Null means the command
 *  names no runnable change, which approval turns into an honest no-op rather than a submission. */
export function expectedAfterIntent(comp: PageComposition, command: BlockIntent): PageComposition | null {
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

/** One edit in words: the block id, and the change. Used by the proposal copy, the wait line and the
 *  applied line, so the visitor reads the same sentence through the whole handshake. */
export function intentLabel(command: BlockIntent): string {
  const id = command.surface.replace(/^block:/, "");
  if (command.action === "block.remove") return `Drop ${id}`;
  if (command.action === "block.span") return `Set ${id} to ${String(command.payload.span)} width`;
  return `Move ${id} ${String(command.payload.direction)}`;
}

/** The panel's copy. A correction and a recovery each say where the proposal came from, because a
 *  visitor approving an edit the model did not propose needs to know that before they press Apply. */
export function proposalCopy(proposal: EditProposal<unknown>): string {
  const label = intentLabel(proposal.command);
  if (proposal.recovery) {
    return `The local model did not return a usable edit: ${proposal.recovery.modelReply.slice(0, 180)}`
      + ` Your request clearly states ${label} on ${proposal.recovery.requestedLabel}`
      + ` (${proposal.recovery.requestedId}). This proposal comes from your explicit request.`
      + " Review it before applying.";
  }
  if (proposal.correction) {
    return `The model proposed ${intentLabel(proposal.correction.proposed)}`
      + ` for ${proposal.correction.proposedLabel} (${proposal.correction.proposedId}).`
      + ` Your request clearly identifies ${label} on ${proposal.correction.requestedLabel}`
      + ` (${proposal.correction.requestedId}). Review the corrected proposal before applying.`;
  }
  return `Proposed edit: ${label}. Check the block ID and change before applying.`;
}

/** The status line under the panel, in the same three voices as `proposalCopy`. */
export function proposalSayText(proposal: EditProposal<unknown>): string {
  const label = intentLabel(proposal.command);
  if (proposal.recovery) {
    return `The local model did not return a usable edit. Review the explicit request-based proposal: ${label}.`;
  }
  if (proposal.correction) {
    return `The model proposed ${intentLabel(proposal.correction.proposed)};`
      + ` your request identifies ${proposal.correction.requestedLabel}`
      + ` (${proposal.correction.requestedId}). Review the corrected edit: ${label}.`;
  }
  return `Review this edit: ${label}.`;
}

const cleared = <Handles>(state: EditState<Handles>): EditState<Handles> =>
  ({ ...state, proposal: null, draft: null });

/** The one function that moves the edit state. Every branch returns a new state and the effects the
 *  canvas must perform, in order. Nothing here throws: a slot that is not the one the event names is
 *  left alone, which is what makes a stale timer harmless. */
export function transition<Handles>(
  state: EditState<Handles>,
  event: EditEvent<Handles>,
): Transition<Handles> {
  switch (event.type) {
    case "edit-proposed": {
      const { proposal } = event;
      return {
        state: { ...state, proposal, draft: null },
        effects: [
          { type: "proposal-shown", copy: proposalCopy(proposal) },
          say(proposalSayText(proposal), "thinking"),
        ],
      };
    }

    case "draft-proposed": {
      const { draft } = event;
      return {
        state: { ...state, draft, proposal: null },
        effects: [
          say(`The Builder prepared ${inWords(draft.names)} from the desk's plan.`
            + " Review the blocks and wording before adding them.", "thinking"),
        ],
      };
    }

    case "proposal-canceled":
      return {
        state: cleared(state),
        effects: [
          { type: "proposal-cleared" },
          say("Canceled. The page did not change.", "reply"),
        ],
      };

    case "apply-edit": {
      const { proposal } = state;
      if (!proposal) return { state, effects: [] };
      const refuse = (text: string, read: SayRead): Transition<Handles> => ({
        state: cleared(state),
        effects: [{ type: "proposal-cleared" }, say(text, read)],
      });
      // The page first, then the door, then the re-read: each of these can have changed since the
      // proposal was shown, and the first one that disagrees wins.
      if (event.current !== proposal.composition) {
        return refuse("The page changed before you approved that edit. Nothing changed; ask again.", "refusal");
      }
      if (!event.doorUp) {
        return refuse("The door is not up, so the approved edit could not reach GRAIN. Nothing changed.", "refusal");
      }
      const { reRead } = event;
      if (reRead.kind !== "command") return refuse(reRead.said, "refusal");
      const changed = reRead.recoveryPresent !== (proposal.recovery !== null)
        || reRead.command.action !== proposal.command.action
        || reRead.command.surface !== proposal.command.surface
        || JSON.stringify(reRead.command.payload) !== JSON.stringify(proposal.command.payload);
      if (changed) {
        return refuse("The proposal no longer matches the current page. Nothing changed; ask again.", "refusal");
      }
      const expected = expectedAfterIntent(event.current, reRead.command);
      if (!expected || sameShape(event.current, expected)) {
        return refuse("That edit would leave the page as it is, so nothing changed.", "reply");
      }
      // A fresh approval starts a fresh wait, so an older late window must not be able to claim the
      // change this one is about to make.
      return {
        state: {
          ...state, proposal: null, draft: null, late: null,
          applying: { expected, description: intentLabel(reRead.command) },
        },
        effects: [
          { type: "proposal-cleared" },
          say("Applying the approved edit through GRAIN…", "thinking"),
          { type: "applying-started", ms: APPLY_WAIT_MS },
          { type: "submit-edit", command: reRead.command },
        ],
      };
    }

    case "apply-failed":
      return {
        state: { ...state, applying: null },
        effects: [
          { type: "applying-timer-cleared" },
          say("The approved edit could not reach GRAIN. The page did not change.", "refusal"),
        ],
      };

    case "apply-timed-out": {
      // Identity, not presence: a timer opened for an older edit must never move a newer one.
      if (state.applying !== event.token) return { state, effects: [] };
      return {
        state: { ...state, applying: null, late: event.token },
        effects: [
          { type: "late-started", ms: LATE_WINDOW_MS },
          say("GRAIN has not changed the canvas yet. If the approved edit lands late, the page will say so.", "refusal"),
        ],
      };
    }

    case "late-expired":
      if (state.late !== event.token) return { state, effects: [] };
      return { state: { ...state, late: null }, effects: [] };

    case "canvas-changed": {
      const { next } = event;
      // The pending draft and proposal are both cancelled, then the edit in flight is settled. These
      // are separate questions, not alternatives: a timed-out edit's `late` window can be open while
      // a fresh proposal or draft is waiting, and the old page settled every open one in a single
      // pass. Returning after the first match would let a landing edit be reported as an unrelated
      // page change, which is the exact lie the late window exists to prevent.
      let after = state;
      const effects: EditEffect[] = [];
      if (after.draft) {
        effects.push(
          { type: "draft-cleared" },
          say("The page changed while the draft was waiting. The draft was discarded; review the current page.", "refusal"),
        );
        after = { ...after, draft: null };
      }
      if (after.proposal) {
        effects.push(
          { type: "proposal-cleared" },
          say("The page changed while the edit was waiting for approval. Ask again against the current page.", "refusal"),
        );
        after = { ...after, proposal: null, draft: null };
      }
      if (after.applying) {
        const settled = after.applying;
        effects.push(
          { type: "applying-timer-cleared" },
          sameShape(next, settled.expected)
            ? say(`Applied: ${settled.description}.`, "command")
            : say("The canvas changed, but it does not match the approved edit. Check the page and use Undo if needed.", "refusal"),
        );
        after = { ...after, applying: null };
      } else if (after.late) {
        const settled = after.late;
        effects.push(
          sameShape(next, settled.expected)
            ? say(`Applied: ${settled.description}. The change landed after the wait.`, "command")
            : say("The canvas changed after the approved edit timed out, but it does not match that edit. Check the page and use Undo if needed.", "refusal"),
        );
        after = { ...after, late: null };
      }
      return { state: after, effects };
    }

    case "accept-draft": {
      const { draft } = state;
      if (!draft) return { state, effects: [] };
      if (event.current !== draft.before) {
        return {
          state: { ...state, draft: null },
          effects: [
            { type: "draft-cleared" },
            say("The page changed before you accepted the draft. Nothing was added; build against the current page.", "refusal"),
          ],
        };
      }
      return { state: { ...state, draft: null }, effects: [{ type: "draft-cleared" }] };
    }

    case "draft-discarded":
      return {
        state: { ...state, draft: null },
        effects: [
          { type: "draft-cleared" },
          say("Draft discarded. The page did not change.", "reply"),
        ],
      };

    case "clear-pending":
      return { state: cleared(state), effects: [{ type: "proposal-cleared" }] };
  }
}
