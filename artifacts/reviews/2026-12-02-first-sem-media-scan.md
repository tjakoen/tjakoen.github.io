# First-semester project media: metadata and OCR scan

Date: 2026-12-02. Scope: the 111 images under `content/media/projects/2026-1st-sem/`.

This is a machine pass to shorten the owner's review, not a privacy clearance. It read file metadata
and OCR text only; it cannot judge faces, hands, small UI text the OCR misread, or what a viewer
recognises.

## Method

- `mdls` over every file for latitude, longitude, authors, creator, where-from and description.
- Each webp converted to png and read by `tesseract`, then searched for emails, handles, account and
  welcome lines, and name-shaped strings.

## Findings

- No file carries GPS coordinates, an author, a creator, a description or a where-from. The webp
  conversion appears to have stripped camera and origin metadata.
- No email address or handle appears in the OCR text. The only addresses are the placeholder
  `you@example.com` and one business contact inside a project's own footer.
- Three images carry text that a person should look at:
  - `hourly/shot-2.webp`: a circle label that reads like a personal name.
  - `rentora/shot-1.webp`: two tenant records with names and amounts. They read as sample data, but
    they are names inside a working screen.
  - `revive-pilates-studio/shot-2.webp`: a business contact address in the page footer.
- The remaining images produced no name-shaped or contact-shaped text.

## What is still the owner's call

Whether the three images above identify anyone, and whether the project screens themselves count as
published student work. The copy on the project pages is de-identified; these images are the part a
machine cannot settle.
