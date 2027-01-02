//=============================================================================
// CardScoring.js
//
// Pure functions for grading cards and formatting grade/rank labels.
// gradeCard() is the only command; all others are queries.
//
// gradeCard input values (1–3) map to the difficulty buttons:
//   ←  Easy button : input=1, rank=Easy  → grade set to 0 directly (clean signal)
//   1  2  3 buttons: input=1/2/3, rank=Core → EMA blend toward input
//   →  Hard button : input=3, rank=Hard  → EMA blend toward 3 + ice delay applied
//=============================================================================
import { CardRank } from "./CardRank.js"
import { GRADE_EMA_ALPHA, GRADE_MAX, ICE_DELAY_DAYS } from "./GlobalParameters.js"
import { parseDate, formatDate } from "../data/Utilities.js"

export function gradeCard(card, input, rank) {
    card.seen++;
    card.lastSeen = Date.now();
    card.rank = rank;

    if (rank === CardRank.Hard) {
        card.added = Date.now() + ICE_DELAY_DAYS * 24 * 60 * 60 * 1000;
    }

    // Easy is a clean signal: collapse grade to 0 regardless of history.
    // All other ranks blend the input into the existing grade via EMA and cap at GRADE_MAX.
    // grade=0 means the card was Easy — treat demotion back to Core as a fresh rating so
    // the grade lands in the normal 1–3 range immediately rather than EMA-blending from 0.
    if (rank === CardRank.Easy) {
        card.grade = 0;
    } else {
        card.grade = (card.grade == null || card.grade === 0)
            ? input
            : Math.min((1 - GRADE_EMA_ALPHA) * card.grade + GRADE_EMA_ALPHA * input, GRADE_MAX);
    }
}

export function gradeLabel(grade) {
    return grade == null ? "—" : grade.toFixed(2);
}

export function rankLabel(rank) { return rank ?? "—"; }

export function cardSummary(card) {
    const added = parseDate(card.added);
    const last = card.lastSeen ? new Date(card.lastSeen) : null;
    const seen = card.seen || 0;
    return `${card.rank} (${gradeLabel(card.grade)}@${seen}x), +${formatDate(added)}, ` +
        `last ${last ? formatDate(last) : 'never'}`;
}
