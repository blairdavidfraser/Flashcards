# Requirements

---

## End State

### Application Overview

DotLingo is a Progressive Web App (PWA) for language flashcard study. It runs in a mobile
browser, is installable on iOS home screen, and works offline via a service worker. Cards
have a foreign-language side and an English side. The user studies by seeing one side and
recalling the other. After revealing the answer the user rates their performance, and the
app uses that rating to decide how often to show the card in the future.

The app is configurable: the username, the set of languages, and the decks available per
language are all stored in localStorage and editable via Settings. Data files are named
`{username}-{language}-{deckname}.txt`. The game menu is built dynamically from these
settings. Data is stored in localStorage. The user can push their data to a GitHub
repository for backup and cross-device sync.

---

### Design Philosophy

**Functional over object-oriented.** Logic lives in pure functions. Only state lives in
classes (the game session and the screen controllers).

**Command-Query Separation (CQS).** A function either returns a value with no side effects
(query) or mutates state and returns nothing (command). Queries use noun or `get`/`is`/
`count`/`find` prefixes. Commands use action verbs (`grade`, `save`, `draw`, `mark`,
`remove`). Reading a name tells you immediately whether the function is safe to call without
consequences.

**Composition.** A game mode is a named combination of a deck selector and a card selector.
Adding a new mode means choosing or writing those two functions — not branching inside
existing classes.

**Single responsibility.** Each module has one job described in its block comment header.

---

### Code Style

Every file opens with a block comment in this exact format:

```
//=============================================================================
// Filename.js
//
// Description of the module's single responsibility. For anything non-obvious
// (an algorithm, a data format, a constraint), explain the why here.
//=============================================================================
```

Inline comments only where the *why* is genuinely non-obvious to a reader. No comments
that describe what the code does — well-named identifiers do that.

---

### GlobalParameters.js

A single file of exported named constants. No logic.

```javascript
export const USERNAME                 = "Blair"; // prefix used in data filenames
export const LANGUAGES                = ["Spanish", "French"]; // default language list
export const GRADE_EMA_ALPHA          = 0.3;   // weight of new rating in grade EMA
export const GRADE_DEFAULT            = 3.0;   // selection weight for unrated cards
export const GRADE_MAX                = 3.0;   // hard cap on grade value
export const GRADE_MIN                = 0.1;   // selection weight floor; Easy cards are set to 0, so this always applies to them
export const GRADE_STRUGGLE_THRESHOLD = 2.8;   // Core cards at/above this are "struggling"
export const GRADE_MAX_HARD_ADDITIONS = 10;    // max Hard cards blended into RecallCore
export const RECALL_CORE_DECK_SIZE    = 100;   // Core cards fed into RecallCore preset
export const RECENCY_EXCLUSION_SIZE   = 5;     // recent cards excluded from random draw
export const ICE_DELAY_DAYS           = 5;     // days a Hard card is hidden after → press
```

Values here are code-level defaults. The app reads username, languages, and deck lists
from localStorage at startup, falling back to these defaults if not set. Settings are
edited via the Settings screen.

---

### CardRank.js

A frozen constant object used as an enum for card ranks. Imported wherever a rank value
is assigned or compared — never use raw string literals in JS code.

```javascript
export const CardRank = Object.freeze({ Hard: 'Hard', Core: 'Core', Easy: 'Easy', Cold: 'Cold' });
```

The values are strings, so serialization is transparent: `CardRank.Hard === 'Hard'`. Raw
string literals are acceptable only at I/O boundaries (data file parsing, HTML onclick
attributes).

---

### Terminology

**Rank** — The user's familiarity with a card. `CardRank` enum: `Hard | Core | Easy | Cold`.
Hard = least familiar; Cold = snoozed indefinitely. Set directly by the button the user
presses; not derived from grade.

**Grade** — A continuous score 1–3 representing historical difficulty, computed via
exponential moving average (α = `GRADE_EMA_ALPHA`). Grade 1 = well known; grade 3 = very
hard. `null` means never rated. Because grade ≥ 1 always, no artificial floor is needed in
selection weighting.

**Category** — A string grouping cards by topic. Used for filtering and for sequential
(Conversations) play.

**Deck** — All cards for one name + language pair (e.g. Blair / Spanish / Vocabulary).

**Active set** — The filtered, ordered list of cards produced by a deck selector for a
session.

**Round** — One card shown from question display through to rating.

**Preset** — A named combination of deck selector, card selector, and direction.

---

### Card.js — Data Class

A plain data container. Constructor only (plus `validate()`). Every field has an inline
comment.

```javascript
this.front     = // foreign-language text
this.back      = // native (English) translation
this.emoji     = // optional single emoji visual cue; shown at reveal
this.category  = // topic or conversation grouping
this.favourite = // boolean; user can star a card; not used for filtering
this.added     = // timestamp (ms); cards with added > now are excluded from play
this.lastSeen  = // timestamp (ms) of last presentation; null if never seen
this.seen      = // integer count of presentations
this.rank      = // familiarity: Hard | Core | Easy | Cold
this.grade     = // EMA difficulty 1–3; null if never rated
this.comment   = // optional learning tip shown at reveal
```

Constructor handles backward-compatible loading from old data (penalty → grade,
numeric level → string rank).

`validate()` — query. Returns false if front or back is empty.

No other methods.

---

### CardScoring.js

Stateless functions. Block comment explains the EMA formula and the ice mechanic.

**`gradeCard(card, input, rank)`** — command.
- `input`: integer 1–3 from the difficulty buttons:
  - `←` Easy button: `input=1, rank='Easy'`
  - Buttons 1 / 2 / 3: `input=1/2/3, rank='Core'`
  - `→` Hard button: `input=3, rank='Hard'`
- Mutates card in place. Returns nothing.
  - `seen++`
  - `lastSeen = Date.now()`
  - `rank = rank`
  - If `rank === 'Easy'`: `grade = 0` (direct set; not EMA — Easy is a clean signal)
  - Otherwise: `grade = (grade === null) ? input : (1 − GRADE_EMA_ALPHA) × grade + GRADE_EMA_ALPHA × input`
  - `grade = Math.min(grade, GRADE_MAX)`
  - If `rank === 'Hard'`: `added = Date.now() + ICE_DELAY_DAYS × 86400000`
    — card is hidden for 5 days, then resurfaces as Hard in future sessions.

**`gradeLabel(grade)`** — query. Returns e.g. `"2.4"`; `"—"` for null.

**`rankLabel(rank)`** — query. Returns `"Hard"`, `"Core"`, `"Easy"`, or `"Cold"`.

**`cardSummary(card)`** — query. One-line string: rank, grade, seen count, added date,
last-seen date. Used in Statistics and card footer.

---

### CardSelection.js

Pure query functions: take a list of cards, return one card. Block comment explains the
weighted random algorithm. The game session manages the recently-used queue
(rolling array capped at `RECENCY_EXCLUSION_SIZE`).

**`RandomByGrade(cards, recentlyUsed)`** — query.
- Excludes cards in `recentlyUsed` (a Set). Falls back to full list if all are excluded.
- Weight per card: `max(card.grade ?? GRADE_DEFAULT, GRADE_MIN)`. No seen-count denominator
  — persistent struggle is a signal to show a card *more*, not less. A card sitting at grade
  3 forever should stay prominent. Easy cards have grade 0 stored, so `GRADE_MIN` always
  applies to them, giving them a small but non-zero selection weight. Non-Easy cards with
  grade below `GRADE_MIN` (possible via EMA) are also floored at `GRADE_MIN` for selection,
  though their stored grade is unchanged.
- Weighted random: normalize weights to sum to 1, draw uniform ∈ [0, 1), walk the list.

**`RandomUniform(cards, recentlyUsed)`** — query.
- Same recency exclusion. All eligible cards have equal weight.

**`Ordered(cards)`** — query.
- Returns `cards[0]`. Used exclusively with `ByCategory`.
- The session maintains the remaining list as a queue. After each draw it removes the card
  from the front. When the queue is empty it calls `ByCategory` again for a fresh shuffle.
- No recency exclusion — position in the list is the contract.

---

### DeckSelection.js

Pure query functions: take the full deck, return an ordered array of eligible cards. Block
comment explains each algorithm.

**`ByRank(deck, { ranks, categories, now })`** — query.
- `ranks`: array of rank strings, e.g. `['Easy']`. `null` = all non-Cold.
- `categories`: Set of strings. Empty = all categories.
- `now`: timestamp for future-date filter (default `Date.now()`).
- Steps: exclude future cards → filter ranks → filter categories →
  sort by lastSeen ascending → Fisher-Yates shuffle.

**`ByCustom(deck, { categories, now })`** — query.
- Implements the Core + Hard-additions blend for RecallCore.
- Core cards: `ByRank(['Core'])` capped at `RECALL_CORE_DECK_SIZE`.
- struggle = count of Core cards where `grade === null || grade >= GRADE_STRUGGLE_THRESHOLD`.
- Hard cards: `ByRank(['Hard'])` capped at `max(0, GRADE_MAX_HARD_ADDITIONS − struggle)`.
- Concatenate Hard + Core, then Fisher-Yates shuffle.
- Rationale: limits Hard-card intrusion when many Core cards are already struggling, so
  the session doesn't become overwhelmed with hard material.

**`ByCategory(deck, { ranks, categories, now })`** — query.
- For sequential (Conversations) play.
- Groups non-Cold, non-future cards by category, preserving file order within each group.
- Filters groups by `categories` if non-empty.
- Rank eligibility per group:
  - `['Easy']` context: group eligible only if all its cards are Easy.
  - `null` / all context: eligible if any cards exist.
  - Any other rank: eligible if at least one card is not Easy.
- Fisher-Yates shuffles the eligible group list (not the cards within groups).
- Concatenates groups in shuffled order; cards within each group remain in file order.
- When the queue is exhausted, the session calls `ByCategory` again for a new shuffle.

---

### Game Session (Game.js / Gameplay.js)

Thin stateful classes. Hold mutable state; delegate all logic to the pure modules above.

State held:
- Deck array (mutated in place as cards are graded).
- Current active set (array rebuilt on session start and when exhausted in sequential mode).
- Recently-used queue (rolling array, not used in sequential mode).
- Current round state: card, direction, question/answer text and speech.
- Session configuration: preset, direction, timeout, categories filter.

`Gameplay.js` wraps `Game.js` and adds persistence (load/save to localStorage) and daily
log recording.

---

### Presets

A preset is a named combination of deck selector, card selector, and direction. The
configuration screen shows presets; the user picks one to start the game.

| Preset | Deck selector | Card selector | Direction |
|---|---|---|---|
| RecallCore | `ByCustom` | `RandomByGrade` | recall |
| RecallReview | `ByRank(['Easy'])` — no limit | `RandomByGrade` | recall |
| RecognitionReview | `ByRank(['Easy'])` — no limit | `RandomUniform` | recognition |
| RecallSequential | `ByCategory` | `Ordered` | recall |

The count shown next to each preset on the config screen is the number of cards the deck
selector would return with the current category filter — except RecallSequential, which
shows the number of eligible conversation groups.

---

### Round Lifecycle

**Direction** — determines which side is the question.
- `recognition`: foreign text shown first, English revealed.
- `recall`: English shown first, foreign revealed.
- `shuffle`: randomly choose recognition or recall each round (50/50).
  RecallSequential is always recall; its direction control is hidden.

**Round begin** — `draw()` called:
1. Card selector picks the next card from the active set.
2. Direction determined (or randomly chosen for shuffle).
3. Question side populated; question-side audio played if enabled.
4. Card footer shows today's recognition / recall count on the left.

**Round reveal** — user taps card (or timer fires):
1. Answer side shown; answer-side audio played if enabled.
2. If recognition: `>>` button shown (no grading). Recognition logged to daily log.
3. If recall/shuffle: difficulty buttons shown (← 1 2 3 →). The button matching the
   card's current rank is highlighted with a green outline as a hint.

**Round end** — user presses a difficulty button (or `>>` for recognition):
1. `gradeCard(card, input, rank)` called.
2. If the card's new rank no longer matches the session's target rank, it is removed from
   the active set (not applicable in RecallSequential).
3. Recall logged to daily log (for recall and shuffle directions).
4. Next round begins.

**Auto-advance** — if session timeout > 0:
- After reveal, automatically advances after `timeout` seconds.
- `>>` button also triggers immediate advance (no grading saved).

---

### Screens

#### Game Menu

The home screen. Shows:
- One row per language. Each row has the language name and a deck dropdown. Selecting a
  deck then clicking Learn, Edit, or Statistics opens the respective screen for that
  language + deck combination.
- The language list and deck list per language come from Settings (localStorage), defaulting
  to `LANGUAGES` and the decks discovered for each language.
- **Deck discovery**: available decks for a language are derived from the service worker's
  PRECACHE list — entries matching `./assets/data/{username}-{language}-*.txt` are parsed
  to extract the deck name. The Settings screen shows this list and lets the user edit it.
- A Daily Log section at the bottom (toggle to expand).

#### Configuration Screen

Shown after clicking Learn. Contains:
- Direction selector: Recognition / Recall / Shuffle radio buttons.
  (Hidden for RecallSequential — always recall.)
- Timeout selector: No timer / 2s / 4s / 8s.
- Category checkboxes (one per category in the deck, all checked by default). Counts
  update live as categories are toggled.
- Preset buttons: RecallCore / RecallReview / RecognitionReview / RecallSequential.
  Each shows the card count (or conversation count) for the current filter.
  RecallSequential only appears for the Conversations deck.
- Back button.

#### Study Area

The main playing screen. Contains:
- **Card**: header row (favourite star on left, category in center), question area (top),
  divider line with emoji, answer area (bottom, hidden until reveal), comment line,
  footer (today's recognition/recall count on left, card summary on right).
- **Swipe gestures**: swipe right reveals the Edit panel; swipe left reveals the Cold (❄️)
  panel. Tapping a revealed panel triggers the action. Tapping the card while swiped
  snaps it back.
- **Difficulty buttons** (shown after reveal in recall mode): ← 1 2 3 →.
  The button matching the card's current rank is highlighted green.
- **>> button** (shown after reveal in recognition mode): advances without grading.
- **Exit button** (shown before reveal): ends the session.

Card content that uses `[cell1, cell2; cell3, cell4]` syntax is rendered as an HTML table.

#### Edit Card

Shown when user swipes to Edit. Contains form fields: Front, Back, Emoji, Category, Comment.
Buttons: Save, Cancel, Delete (with confirm dialog showing card front).

#### Edit Dataset

Full text editor for a deck's pipe-separated data. Contains:
- Title showing deck name.
- Search bar with prev/next navigation.
- Text area.
- Buttons: Select All, Save, Cancel, Save to GitHub.
- GitHub config panel (hidden by default): token, repository (owner/repo), filename prefix.
  Opens when Save to GitHub is pressed and no config is stored, or on 401 error.

#### Statistics

Shows for a selected deck:
- Total cards, current cards (not future-dated), never seen, seen today.
- Counts by rank (Hard, Core, Easy, Cold).
- Counts by category.

#### Daily Log

Collapsible section in the game menu. Shows a rolling 14-day log:
- Flashcard activity rows: date, deck name, recognition count, recall count.
- Other activity rows (manually entered): date, duration (HH:MM), activity description.
- Note rows: free-text notes per date.
- "+ Add Activity" and "+ Add Note" buttons to add entries for today.

#### Settings

Opened from the hamburger menu. Contains:
- **Username** — text field, default from `USERNAME` constant. Used as the filename prefix
  for all data files (`{username}-{language}-{deckname}.txt`).
- **Languages** — editable ordered list of language names (e.g. Spanish, French). Controls
  which language rows appear on the game menu.
- **Decks per language** — for each language, an editable ordered list of deck names.
  Auto-populated on first use by scanning the PRECACHE list for matching filenames.
  Editing this list adds or removes entries from the game menu for that language.
- **Foreign sound** toggle (play the foreign text at round begin and after reveal).
- **Native sound** toggle.

All settings persist to localStorage under key `dotlingo-settings` as a JSON object.
GlobalParameters values serve as the initial defaults when no saved settings exist.

---

### Persistence

**localStorage** — primary storage. Each deck stored as JSON under key `{name}_{language}`.
Daily log stored under `dotlingo-daily-log` and `dotlingo-daily-log-other`.
Settings (username, languages, decks, sound) stored under `dotlingo-settings`.

**GitHub push** — user can push any deck's `.txt` file to a GitHub repository via the
Contents API. Requires a personal access token with `Contents: read+write` permission.
On 401 response, the config panel reopens automatically.

**Service worker** (`sw.js`) — network-first caching strategy. All JS and CSS files are
precached. Data files are not precached (fetched on demand). Cache version is bumped
whenever files are added or behavior changes.

---

### Data File Format

Pipe-separated text files (`assets/data/{prefix}-{Language}-{Name}.txt`). One card per
non-comment line. Eleven columns:

```
front | back | emoji | category | favourite | added | lastSeen | seen | grade | rank | comment
```

- `grade`: float 1–3, or empty if never rated.
- `rank`: string — Hard, Core, Easy, or Cold. New cards default to Hard.
- `added` / `lastSeen`: YYYY-MM-DD dates. `lastSeen` defaults to 1970-01-01 for new cards.
- Comment lines start with `#`. Blank lines are preserved as comments.

Each file has a header comment block describing each field, its valid values, and generation
instructions for use when asking an AI assistant to generate new cards.

---

### Data Migration

When loading from old data (penalty 0-based float, level as numeric integer):
- Card constructor maps: `grade = data.grade ?? data.penalty ?? null`
- Card constructor maps: `rank = data.rank ?? {1:'Hard', 0:'Core', '-1':'Easy', 2:'Cold'}[data.level] ?? 'Core'`

The one-time grade range shift (penalty+1, capped at 3) is applied at startup via a
localStorage migration flag (`dotlingo-grade-v2`). Text data files are updated in a
dedicated migration step (see Step 3).

---

## Step 3: Data Migration

**User prerequisite:** push current progress to GitHub before this step.

- Script to update all `assets/data/Blair-Spanish-*.txt` files: add 1 to each non-null
  grade value, cap at 3.0, update column header comment from `penalty` to `grade`.
- Add startup migration in app: on load, if `dotlingo-grade-v2` flag absent in localStorage,
  add 1 to every non-null grade in every stored deck, save back, set the flag.
- No other changes in this step. User updates app; migration runs once automatically.

---

## Step 4: Behavior Changes

After data is in the 1–3 range:

- Update `GlobalParameters`: `GRADE_STRUGGLE_THRESHOLD = 2.8`, add `GRADE_DEFAULT = 3.0`,
  `GRADE_MAX = 3.0`, `GRADE_MIN = 0.1`, `RECALL_CORE_DECK_SIZE = 100`.
- `RandomByGrade`: weight = `max(grade ?? GRADE_DEFAULT, GRADE_MIN)`; remove seen-count
  denominator. `gradeCard` sets Easy grade to 0, so `GRADE_MIN` always floors Easy cards.
- `ByRank` and `ByCustom`: add Fisher-Yates shuffle to output.
- `gradeCard`: Easy rank sets `grade = 0` directly; apply ice whenever `rank === 'Hard'`;
  remove any remaining difficulty=4 path.

---

## Step 5: Preset System and Settings Screen

- Replace rank buttons in the config screen with RecallCore / RecallReview /
  RecognitionReview / RecallSequential presets.
- Create `ApplicationScreenSettings.js`. Move sound toggles there. Hamburger menu opens
  the settings screen instead of showing inline toggles.

---

## Step 6: Configurable Username, Languages, and Decks

- Add `USERNAME = "Blair"` and `LANGUAGES = ["Spanish", "French"]` to `GlobalParameters.js`.
- Create `Settings.js` — a module that loads/saves the settings object to localStorage
  under key `dotlingo-settings`. Provides defaults from GlobalParameters when no saved
  value exists. Exposes: `get()` (query), `save(settings)` (command).
- **Deck discovery**: add a helper that scans `PRECACHE` (imported from or co-located with
  `sw.js`) for entries matching `./assets/data/{username}-{language}-*.txt` and returns
  the extracted deck names as an array. This runs once at startup to seed the default deck
  list; the result is stored in settings so future startups use the saved list.
- **Game menu**: replace the hardcoded language/deck HTML with a dynamically built list.
  One row per language from settings; each row contains the language name and a `<select>`
  dropdown populated from the deck list for that language. The Learn / Edit / Statistics
  links act on the currently selected deck.
- **Settings screen** (extends Step 5): add Username field, Language list (add/remove
  entries), and per-language Deck list (add/remove entries, pre-populated via discovery).
  Save button writes the updated settings object to localStorage and rebuilds the game menu.
- Update `sw.js`: add `Settings.js` to PRECACHE; bump cache version.

