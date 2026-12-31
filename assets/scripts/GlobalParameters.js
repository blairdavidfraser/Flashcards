//=============================================================================
// GlobalParameters.js
//
// Named constants for all tunable values. Import these instead of using
// magic numbers throughout the codebase.
//=============================================================================

export const GRADE_EMA_ALPHA          = 0.3;   // weight of new result in EMA blend
export const GRADE_STRUGGLE_THRESHOLD = 1.8;   // updated to 2.8 in Step 4
export const GRADE_MAX_HARD_ADDITIONS = 10;
export const RECENCY_EXCLUSION_SIZE   = 5;
export const ICE_DELAY_DAYS           = 5;
