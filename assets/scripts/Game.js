//=============================================================================
// Game.js
//
// Manages a study session: selects cards by rank and weighted probability,
// tracks recency exclusion, and handles conversation-mode sequential play.
//=============================================================================
import { Card } from "./Card.js"
import { GRADE_STRUGGLE_THRESHOLD, GRADE_MAX_HARD_ADDITIONS } from "./GlobalParameters.js"

export class Game {
    #dataset = [];
    #deck = [new Card({ front: "Select a deck to begin.", back: "Select a deck to begin." })];
    #enabled = null;
    #recent = [];
    #rank = 'normal';
    #conversationMode = false;
    #conversationQueue = [];

    get dataset() { return this.#dataset; }
    set dataset(items) {
        this.#dataset = items;
        this.#deck = items.filter(item => item instanceof Card);
        this.#enabled = null;
    }

    get rank() { return this.#rank; }
    set rank(v) { this.#rank = v; this.#enabled = null; }

    get conversationMode() { return this.#conversationMode; }
    set conversationMode(v) { this.#conversationMode = v; this.#enabled = null; this.#conversationQueue = []; }

    removeEnabled(card) {
        if (this.#enabled) this.#enabled = this.#enabled.filter(c => c !== card);
        this.#recent = this.#recent.filter(c => c !== card);
        if (this.#conversationMode) this.#conversationQueue = this.#conversationQueue.filter(c => c !== card);
    }

    constructor(name = null, language = null, logger = null) {
        this.name = name;
        this.language = language;
        this.logger = logger;
        this.direction = 'recall';

        this.configuration = {
            sound: {
                foreign: true,
                native: false
            },
            categories: new Set(),
            recency: 5, // number of recent cards to exclude from selection
            onlyFavourites: false
        };

        this.state = {
            card: null,
            direction: null,
            questionLanguage: null,
            questionText: null,
            questionEmoji: null,
            questionSpeech: null,
            answerLanguage: null,
            answerText: null,
            answerEmoji: null,
            answerSpeech: null,
            answerComment: null
        };
    }

    draw() {
        this.state.card = this.#pickCard() || new Card({ front: `Please add some cards to start playing (count=${this.#deck.length}).` });

        this.state.direction = this.direction === "shuffle"
            ? Math.random() < 0.5 ? 'recognition' : 'recall'
            : this.direction;

        if (this.state.direction === 'recognition') {
            this.state.questionLanguage = this.language; // Question is foreign
            this.state.questionText = this.state.card?.front; // Foreign shown at question time.
            this.state.questionEmoji = ''; // Emoji would be clue to meaning.
            this.state.questionSpeech = this.configuration.sound.foreign ? this.state.card.front : null;
            this.state.answerLanguage = 'English'; // Answer is English
            this.state.answerText = this.state.card.back; // Native shown at reveal time.
            this.state.answerEmoji = this.state.card.emoji || ''; // Reveal emoji if any.
            this.state.answerSpeech = this.configuration.sound.native ? this.state.card.back : null;
            this.state.answerComment = this.state.card.comment || ''; // Show comment if any.
        }
        else { // recall
            this.state.questionLanguage = 'English';
            this.state.questionText = this.state.card.back; // Native shown at question time.
            this.state.questionEmoji = this.state.card.emoji || ''; // Show emoji if any.
            this.state.questionSpeech = this.configuration.sound.native ? this.state.card.back : null;
            this.state.answerLanguage = this.language; // Answer is foreign
            this.state.answerText = this.state.card.front; // Reveal shown at reveal time.
            this.state.answerEmoji = this.state.card.emoji || ''; // Emoji still shows.
            this.state.answerSpeech = this.configuration.sound.foreign ? this.state.card.front : null;
            this.state.answerComment = this.state.card.comment || ''; // Show comment if any.
        }
    }

    rate(difficulty, rank) {
        if (!this.state.card) return;
        const card = this.state.card;
        card.rate(difficulty, rank);
        if (!card.matches(this.#rank)) this.removeEnabled(card);
    }

    #initialize() {
        const now = Date.now();

        // Filter out future and Cold cards, then apply category and favourite filters.
        this.#enabled = this.#deck.filter(c => c.added <= now && !c.isCold());
        this.#enabled = this.#filterByCategory(this.#enabled, this.configuration.categories);
        this.#enabled = this.#enabled.filter(c => !this.configuration.onlyFavourites || c.favourite === true);

        // Further filter the enabled set by rank, which may limit the number of cards for review and normal ranks.
        switch (this.rank) {

            case 'review':
                // Review just picks the 100 rank === -1 cards not seen in longest time
                this.#enabled = this.#filterByRank(this.#enabled, this.rank, 100);
                break;

            case 'normal': {
                const normal = this.#filterByRank(this.#enabled, 'normal');
                const struggle = normal.filter(c => c.grade === null || c.grade >= GRADE_STRUGGLE_THRESHOLD).length;
                const additional = Math.max(0, GRADE_MAX_HARD_ADDITIONS - struggle);
                const hard = this.#filterByRank(this.#enabled, 'hard', additional);
                this.#enabled = hard.concat(normal);
                break;
            }

            case 'all':
                // All uses the full deck with no rank filter.
                break;

            default:
                // For default, just pick by rank.
                this.#enabled = this.#filterByRank(this.#enabled, this.rank);
                break;
        }

        this.logger?.log(`Game.#initialize: ${this.#enabled.length} cards match category and rank filters.`);
    }

    #pickCard() {
        if (this.#conversationMode) {
            if (this.#conversationQueue.length === 0) this.#nextConversation();
            return this.#conversationQueue.length > 0 ? this.#conversationQueue.shift() : null;
        }
        if (this.#enabled == null)
            this.#initialize();
        const card = this.#weightedRandom(this.#filterRecent(this.#enabled, this.#recent));
        if (card) {
            this.#recent.push(card);
            if (this.#recent.length > this.configuration.recency) {
                this.#recent.shift();
            }
        }

        return card;
    }

    #getCategories() {
        const now = Date.now();
        const map = new Map();
        for (const c of this.#deck) {
            if (c.added > now) continue;
            if (this.configuration.onlyFavourites && !c.favourite) continue;
            const cat = c.category || 'Uncategorized';
            if (!map.has(cat)) map.set(cat, []);
            map.get(cat).push(c);
        }
        return map;
    }

    #conversationMatchesRank(activeCards, rank) {
        switch (rank) {
            case 'review': return activeCards.every(c => c.isEasy());
            case 'all':    return true;
            default:       return !activeCards.every(c => c.isEasy());
        }
    }

    #nextConversation() {
        const catMap = this.#getCategories();
        const eligible = [];
        for (const [cat, cards] of catMap) {
            if (this.configuration.categories.size > 0 && !this.configuration.categories.has(cat)) continue;
            const active = cards.filter(c => !c.isCold());
            if (active.length === 0) continue;
            if (this.#conversationMatchesRank(active, this.#rank)) eligible.push({ cat, cards: active });
        }
        if (eligible.length === 0) return;
        const chosen = eligible[Math.floor(Math.random() * eligible.length)];
        this.#conversationQueue = [...chosen.cards];
        this.logger?.log(`Game.#nextConversation: picked '${chosen.cat}', ${chosen.cards.length} cards.`);
    }

    #conversationRankCounts() {
        const catMap = this.#getCategories();
        const counts = { review: 0, normal: 0, hard: 0, new: 0, all: 0, cold: 0 };
        for (const [cat, cards] of catMap) {
            if (this.configuration.categories.size > 0 && !this.configuration.categories.has(cat)) continue;
            const active = cards.filter(c => !c.isCold());
            if (active.length === 0) { counts.cold++; continue; }
            counts.all++;
            if (active.every(c => c.isEasy()))  counts.review++;
            if (!active.every(c => c.isEasy())) counts.normal++;
            if (active.some(c => c.isNew()))    counts.new++;
            if (active.every(c => !c.isEasy())) counts.hard++;
        }
        return counts;
    }

    #filterRecent(cards, recent) {
        const exclude = new Set(recent);
        const filtered = cards.filter(c => !exclude.has(c));

        // Fallback: if everything is filtered out, allow all
        return filtered.length > 0 ? filtered : cards;
    }

    #filterByCategory(cards, categories, n = null) {
        return cards.filter(c => categories.size === 0 || categories.has(c.category))
            .slice(0, n ?? cards.length);
    }

    #filterByRank(cards, rank, n = null) {
        return cards.filter(c => c.matches(rank))
            .sort((a, b) => a.lastSeen - b.lastSeen)
            .slice(0, n ?? cards.length);
    }

    rankCounts() {
        if (this.#conversationMode) return this.#conversationRankCounts();
        const now = Date.now();
        let base = this.#deck.filter(c => c.added <= now);
        base = this.#filterByCategory(base, this.configuration.categories);
        base = base.filter(c => !this.configuration.onlyFavourites || c.favourite === true);
        const cold = base.filter(c => c.isCold()).length;
        base = base.filter(c => !c.isCold());
        const normal = this.#filterByRank(base, 'normal');
        const twos = normal.filter(c => c.grade === null || c.grade >= GRADE_STRUGGLE_THRESHOLD).length;
        const hard = this.#filterByRank(base, 'hard', Math.max(0, GRADE_MAX_HARD_ADDITIONS - twos));
        return {
            normal: hard.concat(normal).length,
            new: this.#filterByRank(base, 'new').length,
            hard: this.#filterByRank(base, 'hard').length,
            review: this.#filterByRank(base, 'review').length,
            all: base.length,
            cold,
        };
    }

    #weightedRandom(cards) {
        let weights = cards.map(c => c.priority());
        let total = weights.reduce((a, b) => a + b, 0);
        let r = Math.random() * total;
        for (let i = 0; i < cards.length; i++) {
            r -= weights[i];
            if (r <= 0) {
                return cards[i];
            }
        }
        return null;
    }

}
