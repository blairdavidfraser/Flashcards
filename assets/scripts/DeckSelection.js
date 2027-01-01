//=============================================================================
// DeckSelection.js
//
// Pure query functions that build an ordered card list from a deck.
// All functions filter out future-dated and Cold cards.
//=============================================================================
import { CardRank } from "./CardRank.js"
import { GRADE_STRUGGLE_THRESHOLD, GRADE_MAX_HARD_ADDITIONS, RECALL_CORE_DECK_SIZE } from "./GlobalParameters.js"

function fisherYates(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

// Returns all eligible cards matching the given ranks and categories, sorted by lastSeen
// ascending so the least-recently-seen cards come first, then Fisher-Yates shuffled for
// randomized presentation. Cold cards and future-dated cards (added > now) are always
// excluded. Pass ranks=null to include all non-Cold ranks.
export function ByRank(deck, { ranks = null, categories = new Set(), now = Date.now() } = {}) {
    let cards = deck.filter(c => c.added <= now && c.rank !== CardRank.Cold);
    if (categories.size > 0) cards = cards.filter(c => categories.has(c.category));
    if (ranks !== null) cards = cards.filter(c => ranks.includes(c.rank));
    cards.sort((a, b) => (a.lastSeen ?? 0) - (b.lastSeen ?? 0));
    return fisherYates(cards);
}

// Blends Core and Hard cards for a normal study session. Starts with all Core cards (capped
// at RECALL_CORE_DECK_SIZE), counts how many are "struggling" (grade null or above
// GRADE_STRUGGLE_THRESHOLD), then fills up to GRADE_MAX_HARD_ADDITIONS Hard card slots —
// reduced one-for-one by struggling Core cards so the session isn't overwhelmed with hard
// material when Core is already difficult. Result is Fisher-Yates shuffled.
export function ByCustom(deck, { categories = new Set(), now = Date.now() } = {}) {
    const normal = ByRank(deck, { ranks: [CardRank.Core], categories, now }).slice(0, RECALL_CORE_DECK_SIZE);
    const struggle = normal.filter(c => c.grade === null || c.grade >= GRADE_STRUGGLE_THRESHOLD).length;
    const hard = ByRank(deck, { ranks: [CardRank.Hard], categories, now })
        .slice(0, Math.max(0, GRADE_MAX_HARD_ADDITIONS - struggle));
    return fisherYates(hard.concat(normal));
}

// Groups cards by category and returns one randomly chosen eligible group for sequential
// (Conversations) play. Cards within the group stay in file order. Rank eligibility:
// ranks=['Easy'] → group must be all Easy; ranks=null → any group; anything else → group
// must have at least one non-Easy card (so fully-reviewed conversations are skipped).
export function ByCategory(deck, { ranks = null, categories = new Set(), now = Date.now() } = {}) {
    const map = new Map();
    for (const c of deck) {
        if (c.added > now) continue;
        if (c.rank === CardRank.Cold) continue;
        const cat = c.category || 'Uncategorized';
        if (!map.has(cat)) map.set(cat, []);
        map.get(cat).push(c);
    }

    const eligible = [];
    for (const [cat, cards] of map) {
        if (categories.size > 0 && !categories.has(cat)) continue;
        const allEasy = cards.every(c => c.rank === CardRank.Easy);
        const easyMode = ranks !== null && ranks.length === 1 && ranks[0] === CardRank.Easy;
        if (easyMode && !allEasy) continue;
        if (!easyMode && ranks !== null && allEasy) continue;
        eligible.push(cards);
    }

    if (eligible.length === 0) return [];
    return eligible[Math.floor(Math.random() * eligible.length)];
}
