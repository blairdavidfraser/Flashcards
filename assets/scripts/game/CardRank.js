//=============================================================================
// CardRank.js
//
// Rank enum for flashcard familiarity levels. Retained for any callers that
// import it; will be retired once all direct string literals are in place.
//=============================================================================
export const CardRank = Object.freeze({
    Hard: 'Hard',
    Core: 'Core',
    Easy: 'Easy',
    Cold: 'Cold',
});
