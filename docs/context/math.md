# math

One module of Excalimathpad, as the code is today. [`CONTEXT.md`](../../CONTEXT.md) holds the
model, the terms and the load-bearing rules, and names every module; the behaviour is in
[the spec](../spec-v1.md), by the section numbers cited here. Read this file when an issue
touches this module, and keep it true in the pull request that changes the module.

**math** (`src/math/`) — the engine. Interface: `evaluateSheet(blocks)`,
with blocks `{ id, source, formats }` already in reading order (`formats`
is the anchor's stored formats: each line is read as `withFormat(text,
entry)`, its stored clause after any clause typed in its text, ADR 0005 step
2; a line that doesn't parse shows as its text alone) → one `SheetLine` per
line, keyed by block id; never throws: each line is read inside one guard,
its parse included (a parse that threw is rethrown there; `statementNames`
still gives the names it assigns), so a throw from outside a line's own
handling is that line's error and the lines below still run (spec section 4,
Unexpected failures, #193): the message is `UNEXPECTED_LINE` (`unexpectedLine`), the result's
`unexpected` holds the failure's raw text and stack, and the typeset form is
the raw source. **Messages are codes** (ADR 0007, spec section 14, 0.6.0, #291; `messages.ts`, pure, no
words): every error, warning, rule warning, failed point and rename refusal is an
`EngineMessage`, a `code` and its arguments (code as typed, a value as the sheet shows it, a
number, or another message: `inCall`'s `inner`); a math.js error is `mathjs` with math.js's
raw text. The engine holds no words and never imports `src/text/`; the overlay and the panel
word a message with `wordMessage` (`src/text/engine.ts`), and the tests that compare English
read results through `src/test/english.ts` (`evaluateSheet`, `planRename`, `inEnglish`). A
`SheetError` carries its message (`sheetMessage`; its `Error.message` is the code);
`thrownMessage` and `messageOf` (`functions.ts`) turn anything thrown into one. math.js's
English is read in four places only, each with its test: `Undefined symbol|function`
(`explain`), `is not a function` (`messageOf`), `Cannot compare units` in a rule's condition,
and ` (char N)` (a rename's comparison; the Português table words it). A `SheetLine` is the line's
`LineResult` (value | error | empty | formula, among others) and its `TypesetLine`, from the same
parse: blank, comment, math (name, expression and note, as TeX), symbols (the line as TeX) or
unparsed (raw source).

**Its files** (#204). `evaluate.ts` is the interface: it runs a sheet (`evaluateSheet`, the
rules, `iterate`, `typesetLine`) and re-exports the three files it is built on, so the app
imports `evaluate.ts` only. `engine.ts` is the only file that creates the math.js instance: the
setup order and the closed routes below, the captured `parse`, the display and solver
instances, the engine's facts (`knownName`, `engineFunctionNames`) and `setMessageSettings`.
`temperature.ts` is what a °C or °F means (below).
`parseLine.ts` reads a line's text into a `ParsedLine` (`readSheetLine`, `splitLines`,
`parseCondition`, the reserved names, what a line defines). `sheetLine.ts` holds the result
types (`SheetLine`, `LineResult`, `TableView`, `PlotView` and the rest) and `UNEXPECTED_LINE`.
`scan.ts` (pure) is the one walk over a line's code that the line forms share: `scanCode`
visits each character outside a string with its bracket depth, by one of two quote rules,
`double` (the range, solve, table and plot readers) or `code` (`lineForm.ts`: a `'` after a
value is a transpose).

`lineForm.ts` (pure) reads a line's comment and its format clause
(`@bold @text-red @yellow`, from the first `@` outside a string) before math.js
sees it (ADR 0005), so a note or a format never reaches math.js. A word with
`if <condition>` is a rule (`FormatRule`: its `words`, condition, exact
`text` and its `start`/`end` in the line). From M4d (#145) a word can be
**joined**, `@text-red+red+bold`: one word, one rule with an `if`; a part
that isn't a format is `Unknown format @blod in @text-red+blod`. `writeRules`
writes a Rules list's `RuleRow`s (a row with its `text` is kept exactly; one
without is `ruleText`, one joined word and one condition), `newRule` is
+ Add rule's row (M4e, #197) and `conditionText` what a condition's field
takes (no `@` or `#` outside a string; `ruleText` also closes a string left
open, so a written rule always reads back as one rule); `writeFormat`
composes the plain words back for the Format tab in a fixed order and keeps
every rule, and `writeCommentFormat` a comment line's (`@bold @upright
@underline @<size> @text-<name> @<highlight>`, M4d, #144); `caretAfterFormat`
says where a press leaves the caret (in the code; in a comment's text, with
its `#`). **The stored format** (spec section 3, Where a line's format
lives, M4e, #195) is also `lineForm.ts`'s, pure: `splitFormat` takes a
line's clause out of its text, `joinClauses` puts a typed clause in front of
a stored one (a typed plain word replaces the stored word of the same
property; rules are all kept), `withFormat` is the line as the engine reads
it, `commitFormat` is what a line commit writes, and `lineFormats` /
`storeFormats` read and write `customData.formats` (one entry per line,
padded or cut; an entry that isn't a clause is none; no text at all for no
format). `pressFormat`, `pressCommentFormat` and `pressRules` are what a
Format tab press writes: the stored clause, and the text only where a clause
typed in it has to move (plain words with a Format tab press, rules with a
Rules list write). A math line carries its `LineFormat` (bold, underline, highlight, text
colour); an unknown clause word is the line's error, reported after the line
ran. A clause's first problem is the form's `formatError`, a code
(`unknownFormat`, `unknownFormatIn`, `commentOnly`: `Unknown format @blod`, and a comment
word on a math line, `@L is for comment lines`). Code that is only a clause is a **formatted comment line**
(M4d, #142): the clause is the comment's `CommentFormat` (a line's words,
`@upright` and a size, `@S`, `@L` or `@XL`; M is the size without one), a
rule there is its error (`rules need a math line`), and with no text after
the `#` the line is blank. A comment line's error is its result; it defines
nothing, so nothing below fails. After a line runs, `runRules` (in `evaluate.ts`) tests its rules in a
`LayeredScope` over the scope with `result` bound, so a condition never
reaches the next line; the first true rule wins per property over the plain
format (`resolveRules`), and the typeset format is the result;
`SheetLine.ruleTruth` says which rules were true for the line's own row (on a
list, at every point; never on a table), so the Format tab names the rule
that sets a property (#144), and `SheetLine.ruleStates` is each rule's
live state for the Rules list (#145): true, false, overridden, a count of
points or rows, or the warning that skipped it (the inner message; the line's warning is
`rule`, `if <condition>: …`, around it). A condition
that can't be decided is one warning per rule. On a list it runs per point
(the summary takes the format only if all are true; the hover counts them);
on a table, per row (`TableView.rowFormats`). `typeset.ts` is the
`toTex` handler of spec section 4, Typesetting names; a name counts as the
sheet's from the line that assigns it down. It also draws **Conditionals and
text, typeset** (#141): `? :` and a three-argument `if()` are one `cases`
brace (`casesTex`), a conditional in the last branch (bracketed or not)
adding rows to it, one in an earlier branch its own brace in its row, and
a brace that is an operator's operand (not a fraction's) in brackets; a
text constant is `\text{“…”}` and `true` / `false` are `\mathrm`. `typesetResult` sets a result's
`math.format` text as number and unit. A plain
input and any line whose value is a function are empty, and their value still
reaches the lines below. All lines
share one scope, fresh for every call (ADR 0003). Each line is parsed once
(captured `parse`) to know what it defines, which turns "Undefined symbol"
into "defined below" / "has an error above". Every known route for an
expression to change the shared math.js instance (`engine.ts`) is closed, each with a
test: `createUnit`, `config`, `import`, `help` (its texts are in neither
build, `noHelpTexts.ts`) and the parser functions are disabled in the namespace (scope-only stubs are bypassed via `parser()`),
and `typed` is shadowed in each run's scope (it cannot be overridden in
the namespace without breaking math.js). Parsed Nodes from `simplifyCore`
/ `simplifyConstant` evaluate against the namespace, where `typed` is the
real registry, so its mutators (`clear`, `addConversion`, ...) are also
disabled in place on `math.typed`. The app units (`appUnits.ts`: `cP`,
`gpm`, ...) are registered once at setup, before `createUnit` is disabled,
and every unit system is then put back as it was, so they show only where
written (spec section 14; a test compares with an engine without them).
A result's `text` is its plain form at 4 significant digits
(`numbers.ts`, pure: `math.format` with `formatOptions`, then `1.235·10⁴`,
`∞`); `resultTex` typesets it (`1.235 \cdot 10^{4}`). Source numbers are
never reformatted. `pump-sizing.test.ts` runs the acceptance sheet's lines,
read from `docs/acceptance/pump-sizing.md`, against the reference at 4 s.f.
(spec section 16); `true-position.test.ts` runs the second sheet's
(`docs/acceptance/true-position.md`, M4e, #202) with the `check` line's
format passed as stored (`SheetBlock.formats`), its chart included (spec
section 15). math.js's own unit system stays fixed at SI, so
units read elsewhere never change a result (#25, ADR 0003). How a result
shows is the app's formatter, `display.ts` (`createDisplay`, given the
instance and the captured `parse`, spec section 5): a trailing `in <unit>`
(`lineForm.ts` takes it off the text: `splitDisplayUnit`, which the unit
slot's `writeDisplayUnit` and a table's or plot's arguments share, so they
read an inch-led unit, `in in^2`, alike, spec section 3, step 3; the
formatter checks it is a pure
unit, read outside the sheet's scope) shows the value in that unit,
balanced if the kind differs; else the kind's unit in the sheet's system
(`unitSystems.ts`: SI with prefixes by default, SI base, USCS, Custom),
else a named SI unit (`V`, `ohm`), else composed base units.
`evaluateSheet(blocks, settings)` takes the system and Digits. An unknown
display unit is the line's error after it ran. Each `SheetLine` also
carries its `warnings` (`warnings.ts`, pure, read before the line runs).
Each function the sheet defines is wrapped once its line has run
(`functions.ts`, `createCalls`): the wrapper checks the argument count,
stops recursion at a fixed depth, prefixes an error from its body with
`in k(1 s): ` (`inCall`), and carries `sheetFunction` (name, parameters); `messageOf`
turns math.js's errors (a value called, a function used as a number) into the app's codes.
`table`, `plot`, `solve` (and from 9a `symbols` and `symbol`) can't be assigned, nor `if` (a
function, with its own message).
**Temperatures** (spec section 5, Temperatures, 0.17.0, #571; `temperature.ts`,
`createTemperatures`, given the instance at setup). math.js multiplies a unit with an offset by its
size, so `guard` wraps the namespace's operators and functions, before `guardEngine`: an argument in
°C or °F goes in as kelvin (`settle`). Beside each result in K, a WeakMap holds its **zeros**: how often it
counts from absolute zero, as a range (`T_3 - T_1` none, `(T_1 + T_3)/2` once, `300 K` either), the unit it was
typed in, and whether that is `unsure`. A value with no zeros is unsure, so one that lost them warns and
isn't silent. **`gate`** refuses a count that is neither once nor none (`temperatureSum`,
`temperatureSubtracted`). Only sums and a number's product take one, so every operation passes its
arguments through it (`pass`), and `hold` does for what a name, an argument or a point gets: `SheetScope`,
`LayeredScope`, a call, a range's points and `evaluate.ts` (a line's or a point's value) call it, so a new
reader needs no rule of its own. `hold` leaves `20 degC` as it is; it only marks it, so `T_1/W` isn't read
as a unit. **A °C in a unit** (`P*0.5 degC/W`): math.js runs it from the left, so `readUnits` has
`OperatorNode` mark `0.5 degC`, or `[0.2, 0.5] degC`, as it runs (`inUnit`), when `beforeUnits` finds it
before units and a division, and they are units there. A °C that math.js leaves of the units of a result
(`1e-3/(12e-6/degC)`) was never typed after a number, so `run` has `derived` make it K, a difference, but
not for a product or a function that hands values on. `inKelvin` reads a formula with `beforeUnits` too.
`operations` names what each function does with temperatures, and one it doesn't name warns as a product
does (`temperatureCounts`, from `warnOfZero`). `checkAlike` is for values of one kind
(`temperatureWithDifference`), `asStep` for a step or a radius, `likeStart` for a solve's unknown. `toUnit`
shows a value, and `warnIfUnsure` warns there (`temperatureOrDifference`); `takeTemperatureWarning` gives
`evaluate.ts` the line's first one.
`inKelvin(node)` rewrites the literals of a formula for the bridge, which knows no offset: for what it
shows only, because its value is the line run as typed.
`temperature.test.ts` holds each operation, line form and message, and `temperatureRandom.test.ts` builds random
lines and compares each with its value worked out in kelvin; `TEMPERATURE_LINES=5000` runs more of them.
**An indexed assignment writes into a copy** (`assignments.ts`, `assignmentsCopy`, 0.17.0, #571): math.js's
`a[1] = 9` changes the matrix that `b = a` and a formula's `past` hold too, so this instance's
`AssignmentNode` gives the name a copy first, with the same values in it. It also refuses an index that
would make the matrix larger than `MAX_POINTS` (`bounded`).
**One statement** (spec section 3, ADR 0005 step 6): `hasTopLevelSemicolon`
(`lineForm.ts`, pure) finds a `;` outside brackets and strings, and
`parseLine` makes it the line's error before any line form is read; every
name the line assigns fails. A `;` in a matrix (`[1, 2; 3, 4]`) is
math.js's.
**Conditionals and text** (spec section 3, M4d; `conditionals.ts`, given
the instance at setup, before `import` is disabled): `if(cond, a, b)` is a
raw-args function in the namespace (`IF_FN`), so only the branch taken
runs. `testCondition` takes only `true` or `false` (a matrix or a list is
its own message), for `if()` and for `? :`, whose `_compile` on this
instance's `ConditionalNode` class `strictConditionals` replaces, so the
node and its text are math.js's own (its TeX is `typeset.ts`'s). `comparisonSignatures` merges
signatures into `equal`, `unequal`, `larger`, `largerEq`, `smaller` and
`smallerEq` (`math.import` merges typed functions): two texts compare
exactly with `==` / `!=`; `<` on text, text against a number or a unit, and a
unit against a bare number are the app's errors, the last naming both values
in the run's settings (`messageSettings`, set by each `evaluateSheet`). A text
shows plain (`display.ts`); `in <unit>` on a text is the line's error after
it ran; a list whose points are all texts summarises as each text counted,
most frequent first (`3 OK, 1 NOT OK`, failed points last).
**Constants** (spec section 5, `constants.ts`, pure data): every math.js
constant in groups, some with a short name (`c`, `k`, `R`, `h`), which
`registerShortConstants` adds to the namespace once at setup. `h` is the
Planck constant, so the hour is `hr`. A short name the sheet also assigns is
the sheet's on every line: `SheetScope` (the run's scope) answers math.js
"Undefined symbol" for it until its line has run, which `explain` words;
the engine's own reads use `holds` and `peek`. `listConstants` gives the
Constants tab its rows.
**The Symbols catalogue** (spec section 4, Symbols tab, M4d; `symbols.ts`,
pure data, no math.js): `SYMBOLS`, every button of the Symbols tab in its
group (`SYMBOL_GROUPS`: Greek, Operators, Functions, Logic, Sheet forms) and
order, each a `SymbolEntry`: its `label` (ρ, √), its `spelling` (`rho`,
`sqrt`), its Greek `row`, the `constant` a Greek letter also is (its math.js
name, read from `CONSTANT_GROUPS`), a sheet form's runnable `example`, and its
`insert`, a `SymbolInsert`: `mode` (`name`, `word`, `prefix`, `spaced`,
`tight`, `wrap`), `text` and `close`. `guess` is `hidden`: a typing
suggestion, not a button. `symbols` (spec section 9a, #403) is a Sheet forms `prefix`, last. Its words are the text tables' (0.6.0, #293): a
group's name is `symbols.groups`, and `symbolHint`, `symbolHover` and
`filterSymbols` read an entry's hint by its group and spelling from the
table they are given, the one shown by default. `constants.ts` holds no
words either: each `ConstantGroup` has an `id`, and the tables describe each
constant by its `name`; `listConstants` gives the group's `id` and no label.
The kinds' names (`unitSystems.ts`) are the tables' `kinds`. It adds no grammar: a test types every entry into a
minimal line and runs it.
A **solve line** (spec section 9) is read as text before math.js sees it
(`solveLine.ts`, pure): a **solved value** is `<name> = solve <lhs> = <rhs>,
for <unknown> = <from> .. <to>` and a **solve function** is
`<name>(<params>) = solve …, guess <unknown> = <expr>`; either one with the
other's clause, or none, is the line's error. Its sides and clause are
parsed with the captured `parse` and compiled once (`solve.ts`,
`createSolver`). Each run evaluates the guess or the range's ends in the
scope at that point with the unknown hidden, then the residual `lhs - rhs`
in a `LayeredScope` where the unknown wins, reduced to SI numbers, so a
dimension mismatch is the app's message. `solver.ts` (pure numbers) has two
searches. `solveNear` steps out from a guess for a sign change, skipping
points with no value (NaN), then runs Brent to 1e-12 relative, 100
iterations at most. From 0.17.0 (#571) a crossing is a root only if the residual goes to zero there
(`goesToZero`: it shrinks with the distance from the crossing, so a steep root passes and a pole or a jump
doesn't); else it steps on, and with no other crossing it is no root. `solveRange` samples 200 points of the range, runs Brent
on each sign change, keeps a crossing only if its residual is at most 1e-6
of its samples' (a pole or a jump isn't a root), and runs a dip pass (golden
section) for double roots; more than 100 roots is an error. The solved value
runs once at its line and holds its roots, ascending: one root is a single
value, several a `SheetList`. It refuses a list in its equation or range
(an index on one is fine). The solve function defines a wrapped function
(`sheetFunction.solve`) that solves at each call over the scope as it is
then. A failure throws a `SheetError`; a guess solve's no root and no
convergence are marked `outsideDomain`, which the `in f(…):` wrapper keeps,
so an outer solve counts a trial point where an inner one failed as having
no value there; every other error fails the outer line at once. A solve's
details ride on its line's `solveDetails` (and on a line that is just one
call to a solve function): a guess solve's method, iterations, residual in
SI and bracket; a range solve's range, points, each root with its residual
and touching mark, and the crossings rejected.
**Lists** (spec section 10, `lists.ts`): a `SheetList` holds point results
(a value or an error) and the first list its line ran over, to name a failed
point. A range line is read as text (`rangeLine.ts`, `[name =] a .. b [step
s]`) and `createRanges` steps it in SI numbers, in the start's unit. A line
whose names include a list runs once per point (`iterate` in `evaluate.ts`):
each list name bound to its i-th value in a `LayeredScope`, lists paired,
one compiled expression, no math.js matrices; a point that throws fails
alone. An aggregate (`min`, `max`, `sum`, `mean`, `count`) over a list is
worked out first and stands in the node as a bound name (`foldAggregates`).
A function body that names an outside list fails at its definition. An
**index** (`indexes.ts`, spec section 3) is the app's: after the parse
(`parseSheet`), each `name[i]` becomes a call to `__index`, a raw-args
function in the namespace that reads the name whole and takes its `i`-th
point, counting from 1 (a single value is a list of one). A name inside an
index never makes a line iterate (`withoutIndexes`), and `iterate` works out
an index on a whole list first (`foldIndexes`), so `Q_s[2] + Q_s` reads the
list. The typesetter shows it as `x_r[2]`, brackets at the baseline. A list
result is `{ kind: 'list', summary, failed }`: its summary as a code (`listSummary` or
`textCounts`, worded where it shows; #292), and the line's
error when points failed (`pointsFailed`, its first failed point's place as `PointAt`; a series
whose every point failed is `everyPointFailed` from the same, never read back from words). A
solved value's summary counts roots by `listSummary`'s `noun`: a `roots` result is `{ written:
true, text }` (up to five written out) or `{ written: false, summary }`. A rule's count on a list
is a `ruleCount` row of the hover, and a plot of two single values names its dot by `against`
(y and x as typed, and their TeX), not by words. A **table line** (`tableLine.ts`, `table(arg, …)`,
each argument with its own `in <unit>`) gives `SheetLine.table`: columns
(header TeX, unit, a header unit slot) and every row's cells in the table
number form (`tableColumn` in `numbers.ts`: zeros kept, whole columns whole).
The overlay draws it as a second grid row inside the line's row; a header
slot is `data-unit-slot="line:column"`, and choosing a unit writes it onto
that argument (`writeArgumentUnit`). A **plot line** (`plotLine.ts`:
`plot(x, y1, …)`, then clauses) gives `SheetLine.plot`, a `PlotView` of plain
numbers in each axis's unit (null for a failed point), marks, failed points
and settings. From M4e (#200) it also holds `dots` (the two-value form and
each `point`, with its label), `circles` (centre and radius along each axis)
and `equal` (y's units per x's unit, for equal scales; the size is then
square); `readPair` and `readCircle` (`plotLine.ts`) read the clauses' text
and `runPlot` checks their values (section 13's M4e rows). `PlotChart.tsx`
draws it under the line with Observable Plot, imported by name in
`plotMarks.ts` and loaded once behind `import()` (`plotDrawing.ts`), rebuilt
only when the view changes; `plotLayout.ts` (pure) works out the ranges, the
equal scales, the ticks and all four margins first, restating D3's ticks and
tick format so a margin fits the very text Plot draws (in the language's grouping, `2 500` in
Português, the narrow space with its own width; #292); legend and title are
HTML, typeset; each failed point's × carries its message as `data-tip`. The
panel run holds the charts in Chromium (jsdom lays nothing out). Its ⚙ (`data-unit-slot="line:gear"`, the slot
target's column `GEAR`) opens `PlotSettings.tsx` on the canvas's click, as a
unit slot does; each change hands back the clause list, which the overlay
writes with `writePlotClauses` as one line commit.
**The limit on math.js's own range and builders** (spec section 10, M4e,
`limits.ts`): `guardEngine(math)`, called last in the engine's setup, wraps
what a line can call (`math.expression.mathWithTransform`; math.js's own code
keeps the functions it was built with) so each guarded function checks its
arguments before it runs: `range` (which `a:b` compiles to) for its points
and its ends, the builders for the values they would build (`builds`), and
the slow calls for their bounds (`SLOW_ARGUMENTS`, `SLOW_BIG`, `SLOW_VALUES`,
`SLOW_PAIRS`, `SLOW_COUNTS`; spec section 14 lists them). A refusal is a
`LimitError`, a `SheetError` that names the call from the values (`refused`: points,
values or too large); the line's own catch names it as typed with `wordLimit`, which finds the
call by running each candidate node again, innermost first (a refused call stops at its check).
`iterate` refuses a list line whose points would hold more than the limit
between them. `MAX_POINTS` in `lists.ts` is the one number. `largeMatrix` in
`evaluate.ts` shows a matrix of more than 20 values as a list result: a row
of values through `listSummary`, a matrix by its size (`matrixSize`), with `listPreview`.
`engineFunctionNames()` lists what a line can call, for the sweep test
(`sweep.test.ts`, whose calls run in a child process, `src/test/sweepChild.ts`).
**A rename** (spec section 4, Renaming a name; section 14, 0.5.0;
`rename.ts`, no React and no Excalidraw): `planRename(blocks, target,
newName, settings)` takes the sheet's blocks in reading order, one assignment
(`RenameTarget`: element, line from 0, name) and the new name, and gives a
`RenamePlan`: `lines`, what Rename writes (each line's new `text` and
`stored` clause, with `uses` and `storedUses`, where the old name stands in
them as they are), the `refusal` if there is one, a code (with a refusal a line's
text is as it is, and nothing may be written), the shadow `warning` (the line's own
`shadows` warning, found by its code and name), and
`changes`, the lines whose result would differ, and `also`, a symbol's later
assignments renamed with it (below; empty for any other rename). Null for a line that doesn't
assign the name. **The offer** (spec section 4, The offer, on a committed
line, #262) has its own entry: `planOffer(blocks, { id, line, from, to },
settings, check)` swaps the line's own `to` back to `from` (the places
`findUses` finds for `to` on that line), reads the reach and the uses of
`from` from there, and keeps only the lines whose text changes, their `uses`
placed in the text as it stands (`unswapped`). It refuses nothing, and is null
when the line doesn't assign `to` or no line would change. "Changes a result"
compares the sheet as it was before the name changed with the renamed one;
`check` false runs no engine and leaves `changes` empty. `assignedName(text,
stored)` is the one name a line defines, or null. `markParts(text, spans)` cuts
a line at its uses for the form's and the card's lists. `applyRename(blocks, lines)` gives the blocks with a plan
written, line ends kept, and `formats` untouched where no stored clause
changed. It has no reader of its own: `evaluate.ts` exports the engine's (`parseLine.ts`),
`readSheetLine(shown, stored)` (a `ParsedLine`, never throws),
`parseCondition` (a rule's condition, as `runRules` parses it),
`isAssignableName` and `isReservedName`. Each place the name's characters
stand (`places`) is tried alone: swapped for a marker no line holds
(`markerFor`), the line is read again, and the place counts only if the
reading is otherwise the same (`signature`: the `ParsedLine` and its
conditions as JSON, without what moves with a text's length) and the marker
has a role in it (`rolesOf`): `target`, the name the line assigns; `before`,
read as the line runs; `after`, read once it has run (a rule, a function's
body, a solve function's parts); `bound`, the line's own (a parameter, a
solve's unknown, a rule's `result`). `findUses` keeps a role by where the
line is in the reach: `target` on the line renamed, `before` below it down
to the next line that assigns the name, `after` from it down to the line
before that one. **A symbol's rename** (spec section 9a, Everywhere else, #406) is a target on
a `symbols` line (`declares`): its reach runs from that line to the line above the next `symbols`
line that defines the name, and every role but `bound` is in it on every line there, so a later
value's left side moves too. `alsoOf` gives the plan's `also`: the later lines whose own
assignment was renamed (`FoundLine.assigned`). `planOffer` reads the same reach for a symbols
line that declares one name. `refusalOf` adds one refusal for a symbol: what a symbols line
can't declare (`declarationRefusal`, which `evaluate.ts` exports with the reader), in that
line's own message, as a `reserved` refusal. The shadow warning needs no rule: the renamed
symbols line raises none. A line that didn't parse reads as the names its text
assigns and nothing else. "Changes a result" is `evaluateSheet` twice,
compared by `sameResult` (`sameResult.ts`, a message by its code and arguments, the two names made one; a proposal's line change calls it with none, [assistant](assistant.md)). `rename.test.ts` holds it: a test for each
use, each thing left alone, each refusal and each "changes a result", a symbol's
reach, its `also` lines and its refusals, and
every name of the Math guide's examples (read by
`src/test/guideExamples.ts`, which `math-guide.test.ts` shares) and of both
acceptance sheets renamed and renamed back.
**The formula library's entries** (spec section 8a, An entry, #372; `formulas.ts`, pure data, no math.js and no words): `FORMULA_ENTRIES`, each a `FormulaEntry`:
its `id`, its `group` (one of `FORMULA_GROUPS`, the seven `FormulaGroupId`s), its `inputs`
(`{ name, value }`, the example value as inserted), its `formulas` (`{ name, expr, unit, in? }`:
`unit` is the unit the result is tested in and is never inserted, `in` a display unit that is),
its `source` (never translated) and its `check`, a second case of some inputs' values by name.
It holds no expected numbers. `formulaLines(entry, values?)` builds the block's math lines from
the fields, inputs then results, each `{ name, role, code }` with no note; the insert planner adds
the title, the comment lines and the notes. Its words are the text tables', by id
([text](text.md)). All 42 are in the set (#379 to #384): Section properties (6), Stress (7), Beam deflection (6),
Buckling (3), Energy and rotation (7), Fluid mechanics (7), Electricity and magnetism (6). **The reference**
(`formulas.reference.ts`, never imports math.js): `FORMULA_REFERENCE`, one plain-number
function per entry id, from the inputs in SI base units to each result in SI base units, by
name. **The book check** (section 8a, The book check) is `src/test/formulaCheck.ts`, one
function per check, each giving an entry's problems (none when it passes): `nameProblems`
(every name unknown to the engine: `knownName`, which `engine.ts` builds from `what` in
`warnings.ts` and the engine's facts, then `SHORT_CONSTANTS` and `isReservedName`),
`runProblems` (the block built and run as one block, with the example values and with `check`,
no error and no warning), `symbolsProblems` (the third run, #393: `symbolsSource` declares every
input on one `symbols` line with its example value's unit, `exampleUnit`, then the results; no
error, no warning and no result a number), `valueProblems` (the block at 12 digits; each result read back by a
separate math.js with the app units and converted to its `unit`, which fails on a wrong
dimension, equals the reference's at 4 significant figures; the inputs are converted to SI there
and handed to the reference) and `wordProblems` (a table's name, description, a note on every
line and on nothing else, assumptions and keywords). `formulas.test.ts` runs all but the words for
every entry, feeds each a broken entry to show it fails, and holds that `formulas.ts` imports
nothing and the reference no math.js; `panelWords.test.ts` runs the words in both tables. A
later entry joins the set by its entry, its reference function and its words.
**The insert planner** (spec section 8a, Placing an entry, #374; `formulaInsert.ts`, beside
`planRename`, no React and no Excalidraw): `planEntryInsert(entry, words)` gives an
`EntryInsert`: the block's `title` (the entry's name), its `lines` (the examples comment, the
math lines of `formulaLines` each with its ` # note`, the assumptions comment, the source
comment; the two comments of its own are `formulas.placed` in the text tables) and `open`, the
line the click opens and its caret: the first input line at the end of its value, else the first
formula line. **"Use yours"** (#375): `planEntryInsert(entry, words, sheet)` takes a
`SheetAround` (the elements above and below the block in reading order) and runs `planUseYours` on
the math lines: `assignedNames` reads each line's `defines` with `readSheetLine`, so an
assignment with an error counts, and so does a name a `symbols` line declares (#393: reused above,
the block's results then formulas in it; below only, in `belowOnly`); an input assigned above becomes the comment
`formulas.placed.usesYours` (its note dropped); a result assigned anywhere gets the first free
`_<n>` in every line of the block (a whole-name swap on the code, never the notes, which stay
keyed by the entry's own name). The `EntryInsert` also carries `reused`, `renames` (old to new,
for the figure) and `belowOnly` (for the toast, `formulas.placed.alsoBelow`), and `open` skips a
reused input (`openLine`). `planUseYours` takes any `FormulaLine`s, so an own entry's inferred
lines go through it too. Held in both languages by `formulaInsert.test.ts`, with a beam-like
sheet whose results the block leaves unchanged.
**An own entry** (#387): `inferInputs(source, formats)` reads each line with its stored clause
(`readSheetLine`); a plain assignment whose value reads no name the block assigns (`bodyNames`,
so called functions count) is an input, every other assigned name a result, each with its line
`index`. `planOwnInsert(entry, words, sheet)` gives an `OwnInsert`: the entry's `title`,
`titleFormat`, `lines` and `formats` as saved, after `planUseYours` on the inferred lines: a
reused input's line becomes the `usesYours` comment and its stored clause is dropped; a taken
result is renamed with `planRename`/`applyRename` over the block alone, once per line that
assigns it, so stored clauses follow and notes keep the old name. `open` is the first input left,
else the first result, caret before the note (`commentStart`, now exported from `lineForm.ts`).
**Figures** (spec section 8a, Figures, #378): `node scripts/figures.mjs` builds one SVG per entry
from its recipe (`RECIPES`, keyed by entry id) and the shared parts (arrowhead, dimension line,
section, hollow, disc, hatching, centre line, tag, load, arrow, turn, pin, roller, wall, uniform, beam, column, ground, block, wheel, pipe, surface, resistor, capacitor, coil, wire), writes `src/figures/<id>.svg` and the generated
`src/figures/figures.ts` (`FIGURES`, id to SVG), all committed; rerun it after changing a recipe.
`figureLabel.ts` is what the script and the app share: `figureLabel` writes a tagged label
(`<text data-name>`, the subscript a smaller lowered `tspan`, Greek names as letters),
`relabel(svg, renames)` rewrites tagged labels for "use yours", and `figureProblems(entry, svg)`
lists labels that aren't the entry's names. `src/figures/figures.test.ts` rebuilds every SVG
byte for byte, checks 240 px wide, `currentColor` and the size, and runs `figureProblems`.
**The bridge** (spec section 9a, How it is built and Formula results; ADR 0009, #398; called by
`evaluate.ts` from #399, so both bundles hold `nerdamer/core`, the plugin's with `buildFunction`
stubbed by `esbuild.plugin.mjs`): `bridge.ts`,
`createBridge(math, parse)` with the engine's instance and captured `parse`, gives
`combine(node, { symbols, order })` for a formula already substituted (`resolve`): `symbols` the
declared names with no value at that line, `order` every sheet name there in first-use order. It
returns `Combined` (`numerator`, `denominator` or null, and `node`, their quotient) or `NotCombined`
(`unsupported` or `tooLarge`, and the node that stopped it), and never throws. `check` is the
subset and the size guard, before nerdamer runs (its bounds are the exported `MAX_*`). Each name,
decimal and call is an `Atom` of an `AtomKind`, which sets its `RANK` in a product; `unitNames`
finds the unit literals. A formula is built as `Parts`, two lists of factors, and nerdamer gets the
denominator as separate `^-1` factors, because its plain parse leaves `v1/(v1*v2)` uncancelled;
`sum` takes the least common multiple of monomial denominators (`lcm`, `monomial`) or their
product. `back` reads nerdamer's text with `parse` (`exact` refuses an integer a double can't hold),
then `tidy`, `ordered` and `restore`, once. nerdamer is `nerdamer/core`'s `Expression.create`,
`numerator()` and `denominator()` only; its own parse uses `expand` inside, which the bridge never
calls. `bridge.test.ts` holds the examples of 9a, each refusal and bound, and that the bridge's
source calls nothing else of nerdamer's and every text it sends holds only placeholders, numbers,
operators, `sqrt` and nerdamer's own `abs`.
**A formula as a line of source** (spec section 9a, Everywhere else, Math assistant; #407;
`formulaText.ts`): `formulaSource(text)` takes a formula's `text` (math.js's own writing,
`4 * F / (pi * d ^ 2)`) and gives `4 F / (pi d^2)` for the [assistant](assistant.md)'s listing.
It parses the text, marks a product implicit where a space still reads as that product (the right
side starts with a name; the left is no division and no product that kept its `*`), lets
math.js write it (`implicit: 'hide'`) and closes up `^`. It then parses what it wrote and
compares the two with every product explicit and every bracket written; if they differ, or
anything throws, it gives `text` back, so what goes is always the formula.
`formulaText.test.ts` holds 9a's examples, each place the `*` stays, and the reading back.
**Formulas with symbols** (spec section 9a, The symbols line and Formula results; #399; in every build since `0.11.0`, #409,
which removed its switch; `isSymbolsLine`, the keyword test on a line's code, is in `lineForm.ts`,
which holds no math.js, so the catalogue and the suggestions read it too, #403). `readSymbols` reads `symbols`/`symbol` and its names before math.js (a
`symbols` `ParsedLine`, which defines its names, so `definedAt` has them); its note is kept, and any
format clause is its `formatError`, `symbolsNoFormat` (#400). In `evaluateSheet` a name the line
can't declare (`declarationRefusal`, `parseLine.ts`: a line form's keyword is `symbolIsLineForm`, a
function's name or `if` `symbolIsFunction`) fails the line and every name on it; otherwise it puts
its names in `symbols` (declared, no value at this line) and in `declared`, which `warnings.ts`
reads as the `declared` fact: from there down a declared name neither shadows nor falls back (a
parameter of that name still warns), until a line fails to assign it. Its typeset form is
`\mathrm{symbols}` and the names, with the note. `symbols` and `symbol` are in `RESERVED`, so `isReservedName` (a rename) refuses them too. Before a parsed line runs,
`substitute` looks for the symbols with no value that it holds, through the `formulas` above too (`freeIn`;
a function or indexed assignment is left alone). With none, the line runs as it is, and reads those formulas'
values through the scope. With one, `substitute` puts the formulas into it with `resolve` (captured in
`engine.ts` before it is disabled), and `formulaLine` makes it a **formula result** (`kind: 'formula'`: `tex` from `lineTex`, `text`, `node`, the
`symbols` it holds in sheet order and the `first`). A symbol before `(` is `symbolNotFunction`,
read by `substitute` before anything runs; then **the unit check** (#401), a run in math.js of the line as typed
with stand-ins, turns only a temperature with no meaning there (its own message, `temperature…`), an
undefined name (as `explain` words it), a value called (`valueNotFunction`) or a unit error (`isUnitError`, math.js's wordings, pinned by
tests; a comparison's isn't one: `unitsDoNotMatch`) into the line's error; then `bridge.combine`, whose refusals are
`formulaTooLarge` and, for `unsupported`, what `needsValue` reads from the line as typed. The
defined name joins `formulas`, and a result that typesets as the line's own right side (products
made explicit) is `empty`. A formula result's `breaks` (#404) is where its own row can break:
`breakPoints` (`bridge.ts`) reads the combined node for the top-level terms of its numerator, or
of the whole formula with no bar, under one `sqrt` or none, and `formulaLine` typesets each term
without its sign and the denominator; null with fewer than two terms. A later numeric assignment takes a name out of `symbols` and `formulas`;
a later symbols line puts it back. **For the Variables tab** (section 9a, Everywhere else, #405) a
line's `variables` (`variablesOf`) hold two more kinds: a `symbol` for each name of a symbols line,
with its unit as declared (null for a pure number, and for a unit that isn't one), or an `error`
when the line could declare none; and a `formula` for a formula line's name, `lineFormula`'s `tex`,
`text` and `unit`, which `formulaLine` sets once the bridge has combined it, so also where the
result is `empty` (it reads as its own equation) or the line's error is its format's or its `in`'s.
The typing list (`sheetNames`) and the assistant's proposal check (`assignedBy`) skip both kinds.
`formulaResults.test.ts` holds 9a's examples line by line.
**Outside the subset** (section 9a, Formula results; #402), in two parts. `needsValue(node, bound)`
reads a node as typed and gives the first name with no value there: `formulaNeedsValue` (the
formula and its first symbol in sheet order, `symbolsIn`), `symbolNeedsValue`, or
`symbolNotFunction` for a symbol before `(`; `needValues` throws it. The line forms that run their
own nodes call it first: a table's and a plot's arguments (so nothing is drawn), a range's parts, a
solved value's sides and range (the unknown is `bound`), and a rule's condition (`result` is
`bound`), where it is the rule's warning; a rule that reads `result` on a formula line gets
`formulaNeedsValue` with the line's name (`lineSymbol`). For every other reader (a function's body,
a plot's clauses) the run's `SheetScope` takes a `StandsFor` (`engine.ts`): `has` is true for a
symbol and a formula, so math.js never falls back to the unit, the constant or the built-in of
that name, and `read` (`readStanding`) throws the same two messages, or gives a formula's value
(`runFormula`) once its symbols all have one. **A formula keeps the values of its own line** (0.17.0,
#571): `formulas` holds each `node` as the bridge wrote it, which is what shows, its expression as `typed`,
which is what runs, and its `past`, what the names stood for there, and
`SheetScope.asOf(past, run)` runs a read with those names as they were, so only the formula's symbols are
read as they are now. `substitute` puts a formula whose name has changed since into a later one as the value it
had (`literal`), and one that can't be written as a value (a function, a list) is `formulaNeedsValue`. A symbol that
the bridge cancelled needs no value: `standInsOf` gives it one. **`runFormula`** runs a formula after those it uses,
one at a time, so a long chain fills no stack, and stops one that reads itself (`endlessRecursion`). It keeps how each
ran: in `formulaValues` for one line, and for the unit check in `checked`, with the symbols' stand-ins, until
a line gives a name that was a symbol above another meaning (`everSymbol`).
**Units on symbols** (#401): `readSymbols` splits each name's part with `splitDisplayUnit`, so the
`symbols` `ParsedLine` has each name's `units` (as typed, and the math.js unit, read by
`display.readTarget`) and the first `unknownUnit`, the line's error once its names are declared.
`evaluateSheet` keeps each declared name's unit in `declaredUnits` (null for a pure number) until a
line fails to assign it. The stand-ins (`standIn`) are 1 of the unit the sheet's system shows the
declared kind in, unprefixed (`display.sheetUnit`: `N`, `m`; `lbf`, `ft` in USCS), and 1 for a pure
number. The run's value gives the formula result its `unitKind` (`display.kindOf`) and its `unit`,
the line's `in` or `display.sheetUnit` of its dimensions; its `unitSlot` is `display.nameSlot`, the
kind's units by name with no values. A run with no quantity (a function's domain, a matrix) leaves
both null and no slot. Two warnings come from the line as it runs (`ranWarnings`, after the
warnings read before it): a formula whose `in` is another kind is `formulaIsIn` (`formulaUnit`: the
kind's unit in the system, else the run's units composed, `N/m`), and a value assigned to a
declared name of another kind is `declaredAs` (`checkDeclared`). The symbols line's typeset form
draws each `\mathrm{in}` and its unit (`unitTex`, read outside the sheet's names) and carries
`declared`: each name, its unit as typed and its kind.
App code must evaluate only
through `evaluateSheet`: math.js functions that depend on the disabled
names (`help`, `rationalize`, a `parser()`'s methods) no longer work. The
only module that imports `mathjs` or `nerdamer`. Depends on: `mathjs`, `nerdamer`.
