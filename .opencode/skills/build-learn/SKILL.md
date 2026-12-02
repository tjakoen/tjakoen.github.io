---
name: build-learn
description: Build, polish, or review a quest, stop, lesson script, rune, task, or region in the portfolio's Learn AI with me path. Use for Learn, the Questbook, the Harbor, or any later region when the work changes what the learner reads, does, earns, or sees on the map.
---

# Build in Learn

Treat the quest, note, Guide script, stop trials, rune checkpoints, and project task as one lesson. Harbor is the reference: a reader starts with a portfolio, adds an AI roadmap, and adds evidence to it while the lessons teach how to brief, draw, build, and check with an AI.

## Trace the learner's route

1. Start with the region and quest order in `content/quests/regions.json`. Find the quest's stops in `view/learn-map/map.html`, the note in `content/notes/`, and its lesson pair in `content/lessons/`. One lesson can cover more than one quest, and a quest can span lesson files. Use the map's stop-to-lesson mapping rather than assuming the indexes match.
2. Write down the one capability each stop gives the reader. Give the Guide a reason for each beat: point at the exact sentence or accessible figure name, explain the idea plainly, or show what to do with it. A digest should tell the reader what to keep. A trial should let them try it with a result they can show or explain.
3. Edit a draft note when it needs an example or clearer explanation. Keep published notes unchanged unless the owner asks for a specific edit. For those notes, work in the quest, Guide script, objectives, trials, or supporting links.

## Make the lesson visible and cumulative

- Use a visual when it answers a question the prose leaves open. Show the drawing and the resulting screen, a repeated part and what it is made of, or the check and what it proves. Follow FIGURES and give each visual an accessible name. Use labeled Mermaid for diagrams and reuse the Questbook's GRAIN viewer. Warm draft diagrams with `bun run diagrams:warm -- --drafts`. For map screenshots, capture both schemes and check the site toggle in the Questbook.
- Connect new concepts to earlier work. A sketch saved beside a brief becomes a file the agent can find; an instruction file points the agent there; a later check compares the result against the same sketch. Repeat the mechanism with a new application each time.
- Keep an optional milestone for each quest in `view/learn-map/quest-tasks.js`. Ask for one action and name the artifact it leaves behind. Show only earlier milestones and the current one. Earlier checkmarks describe the curriculum sequence; they do not assert that the reader did the exercise. Leave stop completion under the reader's control. Explain that a public roadmap URL makes the work inspectable, and give readers an Add evidence action on the card.
- Reserve runes for ideas the learner can carry into another project. Start with one or two per quest; a stop can have none. Tie each rune to a beat that teaches it and explain what it means. Keep earned IDs stable. The notification should let the reader continue, with the achievement available when opened. The badge summarizes the region and its runes; it does not certify the work.
- Recommend related published notes as optional reading. Record promising draft notes with the exact quest and reason they fit; leave publication to the owner.

## Prove the path works

Run `bun tools/lesson-data.ts write` after editing YAML or scripts, and `bun tools/quests.ts write` after changing the quest route or note metadata. Run both commands again with `verify`. Keep stop and beat indexes stable unless you have a migration for existing reader saves.

Walk the rendered route at desktop and phone widths. Read a stop without the Guide, mark it, advance, and verify that the map still shows it done after reload. Advance between stages from a stop panel. Expand the Questbook and verify that it covers the map inside Learn while the shell remains visible. Play a rune beat and open the notification yourself. Check that diagrams render and zoom, previous optional milestones link back to their cards, and Add evidence returns focus to the card after closing the guild profile. Verify both themes and show the owner a rendered result.
