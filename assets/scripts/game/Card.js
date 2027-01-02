//=============================================================================
// Card.js
//
// A class representing a single flashcard, with front and back content.
//=============================================================================
import { CardRank } from "./CardRank.js"

// Backward-compat: old localStorage JSON stores level as a number.
const NUMERIC_LEVEL_TO_RANK = Object.freeze({ '-1': CardRank.Easy, 0: CardRank.Core, 1: CardRank.Hard, 2: CardRank.Cold });

export class Card {

    constructor(data) {
        this.type     = "Card";
        this.front    = data.front?.trim() || "";
        this.back     = data.back?.trim() || "";
        this.emoji    = data.emoji?.trim() || "";
        this.category = data.category?.trim() || "uncategorized";
        this.favourite = data.favourite || false;
        this.added    = data.added || Date.now();
        this.lastSeen = data.lastSeen || null;
        this.seen     = data.seen || 0;
        this.rank     = data.rank ?? NUMERIC_LEVEL_TO_RANK[data.level] ?? CardRank.Core; // CardRank: Easy|Core|Hard|Cold
        this.comment  = data.comment?.trim() || "";
        this.grade    = data.grade ?? data.penalty ?? null; // EMA score, null = never rated
    }

    validate() {
        const okFront = this.front?.trim()?.length > 0;
        const okBack = this.back?.trim()?.length > 0;
        return okFront && okBack;
    }
}
