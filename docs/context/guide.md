# guide

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**guide** (`src/guide/`, spec section 8, Math guide, M4d, #148) — the Math
guide in the app. `markdown.ts` (pure, no DOM and no Node) turns
`docs/math-guide.md` into a tree of elements (`guideTree`, `GuideNode`):
`#`–`###` headings with GitHub's anchors (`slug`) behind `math-guide-`,
paragraphs, lists, tables (`\|` for a pipe), fenced code with an info string,
inline code, bold, italic and links to the guide's own headings. It refuses
anything else, so a link to a file or a site, or a construct the dialog
can't draw, fails the build. `guideModule` is the module both builds hand
the app for `?guide` (typed in `mathGuide.d.ts`): the tree as JSON, so the
bundle holds no Markdown code and nothing sets `innerHTML`. `?text` (`guideTextModule`,
typed in `src/assistant/guideText.d.ts`, 0.7.0, #310) is the file's own text, unchanged,
for the Math assistant's model: a second copy in the bundle, read nowhere else. Both builds pass
each file through `guideAsBuilt` first (spec section 12a, Releases, #408): while a feature's switch
is off, `withoutSection` drops the section `SWITCHED_SECTIONS` names for it and moves the later
ones up one, in headings, contents and links, so `?guide` and `?text` both lack it; a table
row that links to it goes too, and any other link to it fails the build. Today the Formulas tab
is switched, with the formula library (`formulaLibrary`, #391), and with it the Sheet panel's
Formulas row; Formulas with symbols was, until `0.11.0` (#409). The tests and the dev server have
every feature on. `MathGuide.tsx`
is the dialog: React draws the tree in a box that scrolls and starts at
the top (the contents list) with the keyboard; it closes on Esc, ✕ or a
click outside that also started outside; its links scroll within it; its
keys stop at its box. `guideBox.ts` holds `MATH_GUIDE_CLASS` and
`isInMathGuide`, which `listenToCanvas` reads. Depends on: text's reader (`useWords`,
`shownLanguage`), for which guide to draw and the ✕'s words.

**Two files, one shape** (spec section 8, Math guide; 0.6.0, #296). `docs/math-guide.pt-BR.md`
is the guide in Português; both builds carry both trees, and `MathGuide` draws the one for the
language shown (`GUIDES`), so a choice made while it is open changes it at once. Its name is its
first heading's id (`titleId`). `src/test/guideExamples.ts` reads either file (`guideIn`; the
Portuguese tables are headed `Escreva | Mostra | Nota`), and `math-guide.test.ts` runs each
guide's examples against the engine in its own language and checks, section by section, that
the two have the same rows and the same Write cells (`shape`; an italic Write cell, a row that
isn't math, is written in each guide's language, and a grey block's line is compared by its code
before `#`, since the Formulas tab's placed entry has its comments and notes in each language). A formula's Shows cell (section 9a, 0.11.0,
#408) is the formula on one line with its unit beside it, `4 F / (π d²) MPa`: the test compares it
with the formula as a line of source (`formulaSource`, `src/math/formulaText.ts`), `pi` read as
`π`. The Formulas tab's section (spec section 8a, #391) has two more checks there: its grey
block is `planEntryInsert`'s rectangle in that guide's language, and its group lines
(`- **Stress:** …`, `;` between names) are the text table's group and entry names, so renaming an
entry fails until both guides follow. Its one math row (#393) is the `symbols` line that takes
the place of the input lines. `rename.test.ts` renames every name in the examples, a
symbol with its later values. The
Math assistant reads the English guide only (`?text`).
