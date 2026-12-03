# The /learn questbook, walked as a brand-new student (2026-12-04)

A student can finish the whole first quest in about ten seconds without reading a word, and be told they are Level 2. That is the most expensive thing I found, and it sits next to a lot that works well. The questbook is warm, the map teaches itself, and the Harbor feels like a place. The friction is mostly small and mostly in the seams between the map, the book and the guild card, which is where a student without your patience gives up.

This is a walk, not an audit. I played two students in a real browser against the running site, one who listens and one who only reads, then repeated the opening at 375 pixels and tried the keyboard. Eight things below are fixed in this pass, each with a test. The rest are design calls that I ranked and left for you.

## How I walked it, and what I could not check

I ran the site from the *site* preview server (it landed on port 3002 because 3001 was taken) in the browser pane, which is 1024 by 768 at the desktop size. I cleared local storage first, so the first load was a true first load. The phone pass used the pane's 375 by 812 emulation, which is a narrow window with touch hints and not a phone, and I did not try a real device.

I cannot hear. For the recordings I can only say that the right files were requested and that the text typed in step with the first line: the Harbor lines arrived as *0-0.webm* and *0-1.webm* in your voice, and *1-0.ai.webm* and *1-1.ai.webm* once I switched to the AI voice. Whether the Harbor recordings sound right, and whether the clone sounds like a clone, is a listen I did not do.

I did not walk the Add evidence step by hand beyond seeing it in the quest panel. The existing end-to-end test already covers saving the link from the book, and one of my new tests now covers typing it into the guild card with Enter.

## What worked

The first screen of the map is a good teacher. The Harbor sits at the bottom with the lighthouse, the six regions are numbered in the order to read them, and the panel says in one paragraph what the path is and where to start. A student does not need an explanation to find the first quest.

The book itself is the best part. It opens over the map with the note on the left and the Guide on the right, the lit line scrolls into view and the Guide's words type in step with the audio. Pause holds the line. The speed button steps through the speeds. Mute keeps the text and the clock running without the voice, and it remembers the choice. The stop picker lists the stops with a tick for each finished one and carries the previous and next quest at the bottom, and the next-quest confirmation names where you are going and says your progress is saved. Choosing Stay here put focus back on the button I had pressed. The margin rune beside the paragraph that earned it is a nice small reward.

The guild card is clear. It shows the level, the XP to the next one, six medals and an honest note that the save is self-reported and not a credential. Saving a code, wiping the browser and loading it back restored Sam, Apprentice and 250 XP exactly. The AI voice does what the label says: the portrait turns into the robot, the heading reads Meccha-Tjakoen, the new guide, and an AI Voice tag sits on the portrait.

On the phone the map takes the screen, the primary action is one large Open the guide button between two arrows, and the book becomes a full-height sheet with a Note and Lesson switch. The focus indicator is a visible three-pixel outline throughout.

## What went wrong, and how a student hits it

### Fixed in this pass

**A later stop opened on the wrong text on a phone.** A student on a phone presses Begin this stop on stop 2 of the Harbor, the heading says Stop 2 of 2, and the note shows the top of the note, which is stop 1. The book did scroll to the stop's line, but the diagrams in the note upgrade a moment later and grow, which pushed the line off screen. On the desktop it usually lands. The book now puts the line back when an upgrade has moved it away.

**The level-up banner appeared behind the book and could not be announced.** I finished two trials and the Level up banner showed only as a sliver above the book, because it sat under the book in the layering. It was also marked inert along with the rest of the page while the book is open, so a screen reader would never have heard it. It now sits above the book and stays live.

**Enter did nothing in the guild card.** Typing a name and pressing Enter left the card saying Unnamed adventurer. The same held for the evidence link and for a pasted save code, so a student who pastes a code and presses Enter sees no reaction. Enter now presses the button beside the field.

**Copying a save code and restoring one were silent.** The Copy save code button changed its own label for a moment and nothing was announced. Loading a code redrew the card with no word that it had worked. Both now say so in the card's status line: Save code copied, and Progress restored with the level and XP.

**The quest brief promised XP a student cannot earn.** The Harbor's first quest said plus 400 XP. The guild pays 100 for each trial and 25 for each rune and nothing for minutes of reading, so my two-trial run with two runes came to 250. The brief counted 25 for every minute of reading time. It now says plus 200 XP and runes, which is true.

**Begin quest on a finished quest dropped the student at the end.** Replaying a quest where every stop is ticked opened the book on the last stop. It now begins again from the first.

**Undo: open again was a button nobody could read.** On a finished stop in the panel the button said Undo: open again. It now says Mark stop 2 as not done, which pairs with Mark stop 1 as done.

**Reading without the Guide gave no sign of progress.** I scrolled to the bottom of a stop in Read the note only, a rune appeared, and the stop was still not ticked, because I had scrolled faster than a line needs to stay on screen. Nothing told me. The footer now says how many parts are read, for example 3 of 7 parts read, and Every part read when it is done, with a hover note about reading pace.

### Not fixed, ranked

1. **The trial can be earned by clicking Next line.** I pressed Next line seven times in about ten seconds with the voice muted and the book said Chapter complete and paid 100 XP. The trial it ticked says Write one sentence on whether you see yourself as a builder or a coder, and there is no place to write anything. The trial copy asks for work that nothing collects or checks, and the auto-tick, which is a good idea for honest readers, now rewards skipping. The Harbor's own copy is honest about this ("Progress is self-reported, so the only person you can fool is you"), so this is a call about what XP means, not a bug. I would at least add a minimum dwell per line when the Next line button drives the count, the way the reader already has one, or stop paying XP for lines stepped past in under a second. I did not change the pay rules.

2. **A keyboard student starts forty-one stops from the main button.** The first reachable thing in the map is the region list, then every quest, then Start at the Harbor, which is the forty-second stop inside the page. There are no keyboard shortcuts in the book for play, pause or next line, so every line step is a Tab to a button. The fix is a skip link to the panel's main action and a play and next-line key that the note region does not already use.

3. **Two dialogs cover the map on a first visit.** A new student arrives at the map and meets a light or dark question, then a Welcome to the desk card, before they see anything of the questbook. The Welcome card can also appear over an open guild card if it is closed late. This is the desk shell and not the questbook, so it is outside this folder, but it is the first thing a student sees.

4. **On a fresh profile, Start at the Harbor and Continue do the same thing.** Both open quest 1 when nothing is done. Continue should wait until there is something to continue, or Start should step aside once there is.

5. **Three numbers on one screen.** The crumb says Quest 2, Stop 1 of 2, and the Guide card says Chapter 3. Chapter is a count across the whole lesson, which a student cannot see anywhere else. Pick Stop and drop Chapter from the student's view.

6. **A badge earned inside the book waits for the book to close, and the book says nothing.** The check is skipped while the book is open, which is a sensible choice, but a student who finishes a region sees only a rune. One line in the book, Region finished, your badge is on the map, would close the gap.

7. **The save code is not short.** After one quest it is 310 characters. From the lesson data, a student who has covered every line of every stop would carry roughly 5,000 characters for the objectives alone, which I estimated and did not produce by playing the whole path. The file is the real path for a long run, and the card should say so.

8. **Small things.** The Begin this stop button opens the book paused, so a student who expects it to start reading has to find Play. The voice button shows the current voice (TJ's Voice or AI Voice) while the words on it read like the action. The diagrams in the note draw small inside a large empty frame until Fit is pressed, and their labels are hard to read. The Pack tab is a word a new student has no reason to know. On the phone the Unmapped note on the map runs off the right edge and the Not started chip is cut off (it scrolls). The level-up and rune toasts land on top of the Objectives row and the Next quest button while they are up.

### A question for you, not a finding

Twelve lessons have no synthetic flag on any of their takes, for example *draw-it-before-the-ai-builds-it*, *a-test-is-a-check-that-runs-itself* and *the-words-you-will-hear*, and the Harbor is the only lesson with AI alternates. The book labels a take as the AI voice only when it carries the flag, so those lessons would show as TJ's Voice. If they are your own recordings, nothing is wrong. If any of them is the clone, the label is missing. I did not touch the audio folder and cannot tell from here.

## Evidence

The screenshots are in the *learn-student-journey-2026-12-04* folder beside this file, taken in the 1024 by 768 pane unless noted.

- First load, with both desk dialogs over the map: [01-first-load-two-dialogs.jpg](learn-student-journey-2026-12-04/01-first-load-two-dialogs.jpg)
- The quest brief, showing the old plus 400 XP: [02-quest-brief.jpg](learn-student-journey-2026-12-04/02-quest-brief.jpg)
- The book opening paused on the first lit line: [03-book-opens-paused.jpg](learn-student-journey-2026-12-04/03-book-opens-paused.jpg)
- Seven Next line clicks later, Chapter complete and 100 XP: [04-seven-clicks-chapter-complete.jpg](learn-student-journey-2026-12-04/04-seven-clicks-chapter-complete.jpg)
- The trial as a ticked checkbox with no field to write in: [05-trial-is-a-checkbox.jpg](learn-student-journey-2026-12-04/05-trial-is-a-checkbox.jpg)
- The guild card at 250 XP: [06-guild-card.jpg](learn-student-journey-2026-12-04/06-guild-card.jpg)
- Read the note only, a rune earned and no sign of progress: [07-reader-no-progress.jpg](learn-student-journey-2026-12-04/07-reader-no-progress.jpg)
- The AI voice with the robot guide and its label: [08-ai-voice-robot-label.png](learn-student-journey-2026-12-04/08-ai-voice-robot-label.png)
- The phone map with Open the guide: [09-phone-map.jpg](learn-student-journey-2026-12-04/09-phone-map.jpg)
- The phone book opened on stop 2 and showing the top of the note, the bug fixed above: [10-phone-wrong-place.jpg](learn-student-journey-2026-12-04/10-phone-wrong-place.jpg)

Screenshots 01 to 08 and 10 were taken before the fixes. The fixes are checked by tests in the end-to-end file for the learn page. The phone test failed on the old code before I changed anything, and the level-up test failed with my changes to the two script files stashed, which is the check that it tests the bug and not the fix.
