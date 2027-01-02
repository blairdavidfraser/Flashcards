//=============================================================================
// CardSelection.js
//
// Pure query functions that pick one card from a list.
// recentlyUsed is a Set; cards in it are excluded when possible.
//=============================================================================
import { GRADE_DEFAULT, GRADE_MIN } from "./GlobalParameters.js"

function weight(card) {
    return Math.max(card.grade ?? GRADE_DEFAULT, GRADE_MIN);
}

// Weighted random pick: cards with a higher grade (harder/less familiar) get a larger share
// of the probability. Easy cards have grade=0 stored, so GRADE_MIN always floors them to a
// small but non-zero weight. Cards in recentlyUsed are excluded; if that would leave no
// candidates the full list is used as a fallback. Weights are normalized and a single uniform
// draw walks the cumulative sum to pick one card.
export function RandomByGrade(cards, recentlyUsed = new Set()) {
    const eligible = cards.filter(c => !recentlyUsed.has(c));
    const pool = eligible.length > 0 ? eligible : cards;
    if (pool.length === 0) return null;

    const weights = pool.map(weight);
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
}

// Uniform random pick: every eligible card has equal probability. Same recency exclusion
// logic as RandomByGrade. Use this when familiarity should not influence selection — e.g.
// recognition mode, where seeing a card you know well is still useful practice.
export function RandomUniform(cards, recentlyUsed = new Set()) {
    const eligible = cards.filter(c => !recentlyUsed.has(c));
    const pool = eligible.length > 0 ? eligible : cards;
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
}

export function Ordered(cards) {
    return cards.length > 0 ? cards[0] : null;
}
