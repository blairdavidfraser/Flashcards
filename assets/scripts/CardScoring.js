//=============================================================================
// CardScoring.js
//
// Pure functions for grading cards and formatting grade/rank labels.
// gradeCard() is the only command; all others are queries.
//=============================================================================
import { GRADE_EMA_ALPHA, ICE_DELAY_DAYS } from "./GlobalParameters.js"
import { parseDate, formatDate } from "./Utilities.js"

export function gradeCard(card, difficulty, rank) {
    card.seen++;
    card.lastSeen = Date.now();
    card.rank = rank;

    // If the user grades a card as "->" to re-push it into the hard deck, 
    // we delay its next appearance by ICE_DELAY_DAYS.
    if (difficulty === 4) {
        card.added = Date.now() + ICE_DELAY_DAYS * 24 * 60 * 60 * 1000;
    }

    // Difficulty buttons send 1–4; map to a 0–3 contribution (Easy=0, Hard=3).
    // On first rating, grade is set directly to contribution. On repeat ratings,
    // it blends α=30% of the new contribution into the existing grade via EMA:
    // pressing Easy repeatedly drives grade toward 0; pressing Hard drives it toward 3.
    // Higher grade = shown more often.
    const contribution = Math.max(0, difficulty - 1);
    card.grade = card.grade == null
        ? contribution
        : (1 - GRADE_EMA_ALPHA) * card.grade + GRADE_EMA_ALPHA * contribution;
}

export function gradeLabel(grade) {
    return grade == null ? "—" : grade.toFixed(2);
}

export function rankLabel(rank) { return rank ?? "—"; }

export function cardSummary(card) {
    const added = parseDate(card.added);
    const last = card.lastSeen ? new Date(card.lastSeen) : null;
    const seen = card.seen || 0;
    return `${card.rank} (${gradeLabel(card.grade)} @ ${seen}x), +${formatDate(added)}, ` +
        `last ${last ? formatDate(last) : 'never'}`;
}
