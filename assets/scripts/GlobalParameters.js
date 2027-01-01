//=============================================================================
// GlobalParameters.js
//
// Named constants for all tunable values. Import these instead of using
// magic numbers throughout the codebase.
//=============================================================================

export const USERNAME                 = "Blair";             // prefix used in data filenames
export const LANGUAGES                = ["Spanish", "French"]; // default language list

export const GRADE_EMA_ALPHA = 0.3;   // weight of new result in EMA blend
export const GRADE_DEFAULT = 3.0;   // selection weight for unrated cards
export const GRADE_MAX = 3.0;   // hard cap on grade value
export const GRADE_MIN = 0.1;   // selection weight floor
export const GRADE_STRUGGLE_THRESHOLD = 2.8;   // Core cards at/above this are "struggling"
export const GRADE_MAX_HARD_ADDITIONS = 10;    // max Hard cards blended into ByCustom
export const RECALL_CORE_DECK_SIZE = 100;   // Core cards fed into ByCustom
export const RECENCY_EXCLUSION_SIZE = 20;    // recent cards excluded from random draw
export const ICE_DELAY_DAYS = 5;     // days a Hard card is hidden after pressing →
