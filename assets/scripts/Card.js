//=============================================================================
// Card.js
//
// A class representing a single flashcard, with front and back content.
//=============================================================================
import { parseDate, formatDate } from "./Utilities.js"
import { GRADE_EMA_ALPHA, ICE_DELAY_DAYS } from "./GlobalParameters.js"
import { CardRank } from "./CardRank.js"

// Backward-compat: old localStorage JSON stores level as a number.
const NUMERIC_LEVEL_TO_RANK = Object.freeze({ '-1': CardRank.Easy, 0: CardRank.Core, 1: CardRank.Hard, 2: CardRank.Cold });

export class Card {

    constructor(data) {
        this.type    = "Card";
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

    priority() {
        const grade = this.grade == null ? 1 : Math.max(this.grade, 0.1);
        return grade / (1 + this.seen * 0.2);
    }

    rate(difficulty, rank) {
        this.seen++;
        this.lastSeen = Date.now();
        this.rank = rank;

        if (difficulty === 4) {
            this.added = Date.now() + ICE_DELAY_DAYS * 24 * 60 * 60 * 1000;
        }

        // Difficulty is converted to zero-based measure and blended
        // with existing grade using exponential moving average.
        // Clamped to 0 so that rating Easy (difficulty=0) decays toward 0, never negative.
        const contribution = Math.max(0, difficulty - 1);
        this.grade = this.grade == null
            ? contribution
            : (1 - GRADE_EMA_ALPHA) * this.grade + GRADE_EMA_ALPHA * contribution;
    }

    rankName() { return this.rank; }

    matches(rank) {
        switch (rank) {
            case 'new':          return this.isNew();
            case 'hard':
            case CardRank.Hard:  return this.isHard();
            case 'normal':
            case CardRank.Core:  return this.isCore();
            case 'review':
            case 'easy':
            case CardRank.Easy:  return this.isEasy();
            case 'cold':
            case CardRank.Cold:  return this.isCold();
            case 'all':          return !this.isCold();
            default:             return false;
        }
    }

    isHard() { return this.rank === CardRank.Hard; }
    isCore() { return this.rank === CardRank.Core; }
    isEasy() { return this.rank === CardRank.Easy; }
    isCold() { return this.rank === CardRank.Cold; }
    isNew()  { return (this.isHard() || this.isCore()) && (this.seen < 3 || this.added >= Date.now() - ICE_DELAY_DAYS * 24 * 60 * 60 * 1000); }

    summary() {
        const added = parseDate(this.added);
        const last = this.lastSeen ? new Date(this.lastSeen) : null;
        const seen = this.seen || 0;
        return `${this.rankName()} (${this.grade?.toFixed(2) || "null"} @ ${seen}x), +${formatDate(added)}, ` +
            `last ${last ? formatDate(last) : 'never'}`
    }
}
