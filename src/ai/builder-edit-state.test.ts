// src/ai/builder-edit-state.test.ts — the four pending slots and the decisions between them, away
// from the DOM. Written before the module, so every assertion here is a statement about what the
// extraction has to keep rather than a description of what it happened to do.
import { describe, expect, test } from "bun:test";
import {
  APPLY_WAIT_MS, LATE_WINDOW_MS, emptyEditState, expectedAfterIntent, intentLabel, proposalCopy,
  proposalSayText, sameShape, transition,
  type DraftProposal, type EditEffect, type EditProposal, type ReReadCommand,
} from "./builder-edit-state.ts";
import type { PageComposition } from "./composition.ts";
import type { BlockIntent, BlockIntentCorrection, BlockIntentRecovery } from "./block-reasoner.ts";

const composition = (...ids: string[]): PageComposition => ({
  blocks: ids.map((id) => ({ id, component: "block-card", span: "full", data: {}, props: {} })),
  refusals: [],
});

const command = (action: string, surface: string, payload: Record<string, unknown> = {}): BlockIntent =>
  ({ action, surface, payload, said: "" }) as BlockIntent;

const move = command("block.move", "block:b3", { direction: "up" });
const drop = command("block.remove", "block:b4");

/** The page the proposal is read against, held once so the reference equality the canvas relies on
 *  is exercised rather than accidentally defeated by two equal-but-distinct values. */
const page = (): PageComposition => composition("b1", "b2", "b3", "b4");

const proposalOf = (compositionAtAsk: PageComposition, over: Partial<EditProposal> = {}): EditProposal => ({
  command: move,
  raw: "{}",
  handles: {},
  composition: compositionAtAsk,
  ask: "move the callout up",
  correction: null,
  recovery: null,
  ...over,
});

const draftOf = (before: PageComposition, over: Partial<DraftProposal> = {}): DraftProposal => ({
  ask: "another card",
  composition: composition("b1", "b2", "b3", "b4"),
  before,
  names: ["card"],
  ...over,
});

/** Every say effect the transition emitted, in order. */
const lines = (effects: EditEffect[]) =>
  effects.filter((e): e is Extract<EditEffect, { type: "say" }> => e.type === "say")
    .map((e) => ({ text: e.text, read: e.read }));

/** Propose an edit against a page, then approve it, so the tests exercise the real reference. */
const approvedOn = (before: PageComposition, over: Partial<EditProposal> = {}, reRead: ReReadCommand =
  { kind: "command", command: move, recoveryPresent: false }) => {
  const proposed = transition(emptyEditState(), {
    type: "edit-proposed", proposal: proposalOf(before, over),
  });
  return transition(proposed.state, { type: "apply-edit", current: before, doorUp: true, reRead });
};

describe("the approved edit, from proposal to the canvas", () => {
  test("an approved move settles as applied when the canvas changes", () => {
    const before = page();
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(before),
    });
    expect(proposed.state.proposal).not.toBeNull();
    const shown = proposed.effects.find((e) => e.type === "proposal-shown");
    expect(shown && "copy" in shown ? shown.copy : "").toContain("Proposed edit: Move b3 up.");

    const approved = transition(proposed.state, {
      type: "apply-edit", current: before, doorUp: true,
      reRead: { kind: "command", command: move, recoveryPresent: false },
    });
    expect(approved.state.proposal).toBeNull();
    expect(approved.state.applying).toEqual({
      expected: composition("b1", "b3", "b2", "b4"), description: "Move b3 up",
    });
    expect(approved.effects).toContainEqual({ type: "applying-started", ms: APPLY_WAIT_MS });
    expect(approved.effects).toContainEqual({ type: "submit-edit", command: move });
    expect(lines(approved.effects)).toEqual([{ text: "Applying the approved edit through GRAIN…", read: "thinking" }]);

    const landed = transition(approved.state, {
      type: "canvas-changed", next: composition("b1", "b3", "b2", "b4"),
    });
    expect(landed.state.applying).toBeNull();
    expect(landed.effects).toContainEqual({ type: "applying-timer-cleared" });
    expect(lines(landed.effects)).toEqual([{ text: "Applied: Move b3 up.", read: "command" }]);
  });

  test("a canvas change that is not the approved edit is reported as a mismatch, not a success", () => {
    const approved = approvedOn(page());
    const landed = transition(approved.state, {
      type: "canvas-changed", next: composition("b1", "b2", "b3"),
    });
    expect(lines(landed.effects)).toEqual([{
      text: "The canvas changed, but it does not match the approved edit. Check the page and use Undo if needed.",
      read: "refusal",
    }]);
  });

  test("an edit that times out is held as late, and the late landing is reported as landed", () => {
    const approved = approvedOn(page());
    const token = approved.state.applying!;
    const timedOut = transition(approved.state, { type: "apply-timed-out", token });
    expect(timedOut.state.applying).toBeNull();
    expect(timedOut.state.late).toBe(token);
    expect(timedOut.effects).toContainEqual({ type: "late-started", ms: LATE_WINDOW_MS });
    expect(lines(timedOut.effects)).toEqual([{
      text: "GRAIN has not changed the canvas yet. If the approved edit lands late, the page will say so.",
      read: "refusal",
    }]);

    const landed = transition(timedOut.state, { type: "canvas-changed", next: token.expected });
    expect(landed.state.late).toBeNull();
    expect(lines(landed.effects)).toEqual([{
      text: "Applied: Move b3 up. The change landed after the wait.", read: "command",
    }]);
  });

  test("a change after the timeout that is not that edit is named as a mismatch", () => {
    const approved = approvedOn(page());
    const token = approved.state.applying!;
    const timedOut = transition(approved.state, { type: "apply-timed-out", token });
    const other = transition(timedOut.state, {
      type: "canvas-changed", next: composition("b1", "b2", "b3"),
    });
    expect(lines(other.effects)).toEqual([{
      text: "The canvas changed after the approved edit timed out, but it does not match that edit. Check the page and use Undo if needed.",
      read: "refusal",
    }]);
  });

  test("a late landing settles even while a fresh proposal is waiting", () => {
    const first = approvedOn(page());
    const token = first.state.applying!;
    const timedOut = transition(first.state, { type: "apply-timed-out", token });
    const proposedAgain = transition(timedOut.state, {
      type: "edit-proposed", proposal: proposalOf(page()),
    });
    const landed = transition(proposedAgain.state, { type: "canvas-changed", next: token.expected });
    expect(landed.state.late).toBeNull();
    expect(landed.state.proposal).toBeNull();
    expect(landed.effects).toContainEqual({ type: "proposal-cleared" });
    expect(lines(landed.effects)).toEqual([
      {
        text: "The page changed while the edit was waiting for approval. Ask again against the current page.",
        read: "refusal",
      },
      { text: "Applied: Move b3 up. The change landed after the wait.", read: "command" },
    ]);

    const mismatched = transition(proposedAgain.state, {
      type: "canvas-changed", next: composition("b1", "b2", "b3"),
    });
    expect(lines(mismatched.effects).at(-1)).toEqual({
      text: "The canvas changed after the approved edit timed out, but it does not match that edit. Check the page and use Undo if needed.",
      read: "refusal",
    });
  });

  test("the late window closes, and a stale timer never closes a newer one", () => {
    const first = approvedOn(page());
    const firstToken = first.state.applying!;
    const timedOut = transition(first.state, { type: "apply-timed-out", token: firstToken });
    const closed = transition(timedOut.state, { type: "late-expired", token: firstToken });
    expect(closed.state.late).toBeNull();
    expect(closed.effects).toEqual([]);

    const second = approvedOn(page());
    const secondToken = second.state.applying!;
    expect(secondToken).not.toBe(firstToken);
    // the old window's timer fires after a new edit is already in flight: it must not touch it
    const stale = transition(second.state, { type: "late-expired", token: firstToken });
    expect(stale.state.applying).toBe(secondToken);
    expect(stale.state.late).toBeNull();
  });

  test("an applying edit blocks another prompt, which is the slot the canvas gates on", () => {
    expect(approvedOn(page()).state.applying).not.toBeNull();
  });
});

describe("the proposal's refusals", () => {
  test("canceling says so and clears the panel", () => {
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(page()),
    });
    const canceled = transition(proposed.state, { type: "proposal-canceled" });
    expect(canceled.state.proposal).toBeNull();
    expect(canceled.effects).toContainEqual({ type: "proposal-cleared" });
    expect(lines(canceled.effects)).toEqual([{ text: "Canceled. The page did not change.", read: "reply" }]);
  });

  test("an approval after the page changed is refused before the door", () => {
    const before = page();
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(before),
    });
    const refused = transition(proposed.state, {
      type: "apply-edit", current: composition("b1", "b2", "b3"), doorUp: true,
      reRead: { kind: "command", command: move, recoveryPresent: false },
    });
    expect(refused.state.proposal).toBeNull();
    expect(refused.effects.some((e) => e.type === "submit-edit")).toBe(false);
    expect(lines(refused.effects)).toEqual([{
      text: "The page changed before you approved that edit. Nothing changed; ask again.", read: "refusal",
    }]);
  });

  test("an approval with the door down is refused before the door", () => {
    const before = page();
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(before),
    });
    const refused = transition(proposed.state, {
      type: "apply-edit", current: before, doorUp: false,
      reRead: { kind: "command", command: move, recoveryPresent: false },
    });
    expect(refused.effects.some((e) => e.type === "submit-edit")).toBe(false);
    expect(lines(refused.effects)).toEqual([{
      text: "The door is not up, so the approved edit could not reach GRAIN. Nothing changed.", read: "refusal",
    }]);
  });

  test("a re-read that no longer agrees with the proposal is refused, and a reply is quoted", () => {
    const changed = approvedOn(page(), {}, {
      kind: "command", command: drop, recoveryPresent: false,
    });
    expect(lines(changed.effects)).toEqual([{
      text: "The proposal no longer matches the current page. Nothing changed; ask again.", read: "refusal",
    }]);

    const replied = approvedOn(page(), {}, { kind: "reply", said: "There is no verb for that." });
    expect(lines(replied.effects)).toEqual([{ text: "There is no verb for that.", read: "refusal" }]);
  });

  test("an approved edit with nothing to change never reaches the door", () => {
    // dropping b4 from a page without b4 leaves the page as it is
    const before = composition("b1", "b2", "b3");
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(before, { command: drop }),
    });
    const none = transition(proposed.state, {
      type: "apply-edit", current: before, doorUp: true,
      reRead: { kind: "command", command: drop, recoveryPresent: false },
    });
    expect(none.state.proposal).toBeNull();
    expect(none.effects.some((e) => e.type === "submit-edit")).toBe(false);
    expect(lines(none.effects)).toEqual([{
      text: "That edit would leave the page as it is, so nothing changed.", read: "reply",
    }]);
  });

  test("a door that throws drops the applying edit instead of leaving it pending", () => {
    const approved = approvedOn(page());
    const failed = transition(approved.state, { type: "apply-failed" });
    expect(failed.state.applying).toBeNull();
    expect(failed.effects).toContainEqual({ type: "applying-timer-cleared" });
    expect(lines(failed.effects)).toEqual([{
      text: "The approved edit could not reach GRAIN. The page did not change.", read: "refusal",
    }]);
  });

  test("clearing pending slots says nothing and leaves the copy to its caller", () => {
    const proposed = transition(emptyEditState(), {
      type: "edit-proposed", proposal: proposalOf(page()),
    });
    const cleared = transition(proposed.state, { type: "clear-pending" });
    expect(cleared.state.proposal).toBeNull();
    expect(cleared.effects).toEqual([{ type: "proposal-cleared" }]);
  });
});

describe("the build draft", () => {
  test("a draft is stored with its before-page and announced", () => {
    const drafted = transition(emptyEditState(), { type: "draft-proposed", draft: draftOf(composition("b1", "b2", "b3")) });
    expect(drafted.state.draft).not.toBeNull();
    expect(lines(drafted.effects)).toEqual([{
      text: "The Builder prepared card from the desk's plan. Review the blocks and wording before adding them.",
      read: "thinking",
    }]);
  });

  test("a canvas change discards the waiting draft and names why", () => {
    const drafted = transition(emptyEditState(), { type: "draft-proposed", draft: draftOf(composition("b1", "b2", "b3")) });
    const changed = transition(drafted.state, { type: "canvas-changed", next: composition("b1", "b2") });
    expect(changed.state.draft).toBeNull();
    expect(changed.effects).toContainEqual({ type: "draft-cleared" });
    expect(lines(changed.effects)).toEqual([{
      text: "The page changed while the draft was waiting. The draft was discarded; review the current page.",
      read: "refusal",
    }]);
  });

  test("a draft is only accepted against the page it was built on", () => {
    const before = composition("b1", "b2", "b3");
    const drafted = transition(emptyEditState(), { type: "draft-proposed", draft: draftOf(before) });
    const refused = transition(drafted.state, { type: "accept-draft", current: composition("b1", "b2", "b3", "b9") });
    expect(refused.state.draft).toBeNull();
    expect(refused.effects).toContainEqual({ type: "draft-cleared" });
    expect(lines(refused.effects)).toEqual([{
      text: "The page changed before you accepted the draft. Nothing was added; build against the current page.",
      read: "refusal",
    }]);

    const acceptedDraft = transition(emptyEditState(), { type: "draft-proposed", draft: draftOf(before) });
    const accepted = transition(acceptedDraft.state, { type: "accept-draft", current: before });
    expect(accepted.state.draft).toBeNull();
    expect(accepted.effects).toEqual([{ type: "draft-cleared" }]);
  });

  test("discarding a draft says so", () => {
    const drafted = transition(emptyEditState(), { type: "draft-proposed", draft: draftOf(composition("b1")) });
    const discarded = transition(drafted.state, { type: "draft-discarded" });
    expect(discarded.effects).toContainEqual({ type: "draft-cleared" });
    expect(lines(discarded.effects)).toEqual([{ text: "Draft discarded. The page did not change.", read: "reply" }]);
  });
});

describe("the proposal copy says which path proposed it", () => {
  const correction: BlockIntentCorrection = {
    command: drop, proposed: command("block.span", "block:b2", { span: "half" }),
    requestedId: "b4", requestedLabel: "second card", proposedId: "b2", proposedLabel: "first card",
  };
  const recovery: BlockIntentRecovery = {
    command: drop, requestedId: "b4", requestedLabel: "second card",
    modelReply: "I could not identify an action.",
  };

  test("plain, correction and recovery each keep their own words", () => {
    const plain = proposalOf(page(), { command: drop });
    expect(proposalCopy(plain)).toBe("Proposed edit: Drop b4. Check the block ID and change before applying.");
    expect(proposalSayText(plain)).toBe("Review this edit: Drop b4.");

    const corrected = proposalOf(page(), { command: drop, correction });
    expect(proposalCopy(corrected)).toContain("The model proposed Set b2 to half width for first card (b2)");
    expect(proposalCopy(corrected)).toContain("Your request clearly identifies Drop b4 on second card (b4)");
    expect(proposalCopy(corrected)).toContain("Review the corrected proposal before applying.");
    expect(proposalSayText(corrected)).toBe(
      "The model proposed Set b2 to half width; your request identifies second card (b4). Review the corrected edit: Drop b4.",
    );

    const recovered = proposalOf(page(), { command: drop, recovery });
    expect(proposalCopy(recovered)).toContain("The local model did not return a usable edit: I could not identify an action.");
    expect(proposalCopy(recovered)).toContain("This proposal comes from your explicit request. Review it before applying.");
    expect(proposalSayText(recovered)).toBe(
      "The local model did not return a usable edit. Review the explicit request-based proposal: Drop b4.",
    );
  });
});

describe("the composition helpers the edit path reads", () => {
  test("sameShape compares ids in order and each span, and nothing else", () => {
    expect(sameShape(composition("b1", "b2"), composition("b1", "b2"))).toBe(true);
    expect(sameShape(composition("b1", "b2"), composition("b2", "b1"))).toBe(false);
    const one = composition("b1");
    expect(sameShape(one, { ...one, blocks: [{ ...one.blocks[0]!, span: "half" }] })).toBe(false);
  });

  test("the expected composition is the one the approved verb should leave", () => {
    expect(expectedAfterIntent(composition("b1", "b4"), drop)).toEqual(composition("b1"));
    expect(expectedAfterIntent(composition("b1", "b2", "b3"), move)).toEqual(composition("b1", "b3", "b2"));
    const one = composition("b1");
    expect(expectedAfterIntent(one, command("block.span", "block:b1", { span: "half" })))
      .toEqual({ ...one, blocks: [{ ...one.blocks[0]!, span: "half" }] });
    expect(expectedAfterIntent(one, command("block.move", "block:b1", { direction: "sideways" }))).toBeNull();
  });

  test("an intent reads as one short line", () => {
    expect(intentLabel(drop)).toBe("Drop b4");
    expect(intentLabel(move)).toBe("Move b3 up");
    expect(intentLabel(command("block.span", "block:b3", { span: "full" }))).toBe("Set b3 to full width");
  });
});
