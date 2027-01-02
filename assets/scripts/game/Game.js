//=============================================================================
// Game.js
//
// Manages a study session. Thin stateful class: holds mutable state and
// delegates card selection, deck selection, and scoring to pure modules.
//
// The deck selector, card selector, and eviction predicate are injected
// by the caller (via setters) so Game has no knowledge of preset names.
// Gameplay.js maps preset names to these function combinations.
//=============================================================================
import { Card } from "./Card.js"
import { CardRank } from "./CardRank.js"
import { gradeCard } from "./CardScoring.js"
import { RandomByGrade, Ordered } from "./CardSelection.js"
import { ByRank, ByCustom } from "./DeckSelection.js"
import { GRADE_STRUGGLE_THRESHOLD, GRADE_MAX_HARD_ADDITIONS, ICE_DELAY_DAYS, RECENCY_EXCLUSION_SIZE } from "./GlobalParameters.js"

export class Game {
    #dataset = [];
    #deck = [new Card({ front: "Select a deck to begin.", back: "Select a deck to begin." })];
    #enabled = null;
    #recent = [];
    #conversationQueue = [];

    // Injected by Gameplay.setPreset(). Defaults match RecallCore behaviour.
    #deckSelectorFn = (deck, opts) => ByCustom(deck, opts);
    #cardSelectorFn = RandomByGrade;
    #retainCardFn   = (card) => card.rank === CardRank.Core;  // null = never evict

    get dataset() { return this.#dataset; }
    set dataset(items) {
        this.#dataset = items;
        this.#deck = items.filter(item => item instanceof Card);
        this.#enabled = null;
    }

    set deckSelector(fn) { this.#deckSelectorFn = fn; this.#enabled = null; this.#conversationQueue = []; }
    set cardSelector(fn) { this.#cardSelectorFn = fn; this.#enabled = null; this.#conversationQueue = []; }
    set retainCard(fn)   { this.#retainCardFn = fn; }

    // Derived: conversation mode is active when the card selector is Ordered.
    get conversationMode() { return this.#cardSelectorFn === Ordered; }

    removeEnabled(card) {
        if (this.#enabled) this.#enabled = this.#enabled.filter(c => c !== card);
        this.#recent = this.#recent.filter(c => c !== card);
        if (this.conversationMode) this.#conversationQueue = this.#conversationQueue.filter(c => c !== card);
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
            recency: RECENCY_EXCLUSION_SIZE,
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
            this.state.questionLanguage = this.language;
            this.state.questionText = this.state.card?.front;
            this.state.questionEmoji = '';
            this.state.questionSpeech = this.configuration.sound.foreign ? this.state.card.front : null;
            this.state.answerLanguage = 'English';
            this.state.answerText = this.state.card.back;
            this.state.answerEmoji = this.state.card.emoji || '';
            this.state.answerSpeech = this.configuration.sound.native ? this.state.card.back : null;
            this.state.answerComment = this.state.card.comment || '';
        }
        else { // recall
            this.state.questionLanguage = 'English';
            this.state.questionText = this.state.card.back;
            this.state.questionEmoji = this.state.card.emoji || '';
            this.state.questionSpeech = this.configuration.sound.native ? this.state.card.back : null;
            this.state.answerLanguage = this.language;
            this.state.answerText = this.state.card.front;
            this.state.answerEmoji = this.state.card.emoji || '';
            this.state.answerSpeech = this.configuration.sound.foreign ? this.state.card.front : null;
            this.state.answerComment = this.state.card.comment || '';
        }
    }

    grade(difficulty, rank) {
        if (!this.state.card) return;
        const card = this.state.card;
        gradeCard(card, difficulty, rank);
        if (this.#retainCardFn && !this.#retainCardFn(card)) this.removeEnabled(card);
    }

    #initialize() {
        const { categories, onlyFavourites } = this.configuration;
        const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;
        this.#enabled = this.#deckSelectorFn(deck, { categories });
        this.logger?.log(`Game.#initialize: ${this.#enabled.length} cards.`);
    }

    #pickCard() {
        if (this.conversationMode) {
            if (this.#conversationQueue.length === 0) {
                const { categories, onlyFavourites } = this.configuration;
                const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;
                this.#conversationQueue = this.#deckSelectorFn(deck, { categories });
                this.logger?.log(`Game.#pickCard: new conversation, ${this.#conversationQueue.length} cards.`);
            }
            const card = Ordered(this.#conversationQueue);
            if (card) this.#conversationQueue.shift();
            return card;
        }

        if (this.#enabled == null) this.#initialize();
        const card = this.#cardSelectorFn(this.#enabled, new Set(this.#recent));
        if (card) {
            this.#recent.push(card);
            if (this.#recent.length > this.configuration.recency) this.#recent.shift();
        }
        return card;
    }

    rankCounts() {
        if (this.conversationMode) return this.#conversationRankCounts();
        const { categories, onlyFavourites } = this.configuration;
        const now = Date.now();
        const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;

        let base = deck.filter(c => c.added <= now);
        if (categories.size > 0) base = base.filter(c => categories.has(c.category));
        const cold = base.filter(c => c.rank === CardRank.Cold).length;

        const normalCards = ByRank(deck, { ranks: [CardRank.Core], categories });
        const struggle = normalCards.filter(c => c.grade === null || c.grade >= GRADE_STRUGGLE_THRESHOLD).length;
        const hardCapped = ByRank(deck, { ranks: [CardRank.Hard], categories })
            .slice(0, Math.max(0, GRADE_MAX_HARD_ADDITIONS - struggle));
        return {
            normal: hardCapped.concat(normalCards).length,
            new: ByRank(deck, { ranks: null, categories }).filter(c => this.#isNew(c)).length,
            hard: ByRank(deck, { ranks: [CardRank.Hard], categories }).length,
            review: ByRank(deck, { ranks: [CardRank.Easy], categories }).length,
            all: ByRank(deck, { ranks: null, categories }).length,
            cold,
        };
    }

    presetCounts() {
        const { categories, onlyFavourites } = this.configuration;
        const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;

        const normalCards = ByRank(deck, { ranks: [CardRank.Core], categories });
        const struggle = normalCards.filter(c => c.grade === null || c.grade >= GRADE_STRUGGLE_THRESHOLD).length;
        const hardCapped = ByRank(deck, { ranks: [CardRank.Hard], categories })
            .slice(0, Math.max(0, GRADE_MAX_HARD_ADDITIONS - struggle));
        const easyCards = ByRank(deck, { ranks: [CardRank.Easy], categories }).length;

        let recallSequential = 0;
        if (this.conversationMode) recallSequential = this.#conversationRankCounts().all;

        return {
            recallCore: hardCapped.concat(normalCards).length,
            easyCards,
            recallSequential,
        };
    }

    deckSummary() {
        const now = Date.now();
        return {
            total:  this.#deck.length,
            new:    this.#deck.filter(c => c.seen === 0 && c.added <= now).length,
            future: this.#deck.filter(c => c.added > now).length,
        };
    }

    #isNew(card) {
        return (card.rank === CardRank.Hard || card.rank === CardRank.Core) &&
            (card.seen < 3 || card.added >= Date.now() - ICE_DELAY_DAYS * 24 * 60 * 60 * 1000);
    }

    #conversationRankCounts() {
        const { categories, onlyFavourites } = this.configuration;
        const now = Date.now();
        const map = new Map();
        for (const c of this.#deck) {
            if (c.added > now) continue;
            if (onlyFavourites && !c.favourite) continue;
            const cat = c.category || 'Uncategorized';
            if (!map.has(cat)) map.set(cat, []);
            map.get(cat).push(c);
        }
        const counts = { review: 0, normal: 0, hard: 0, new: 0, all: 0, cold: 0 };
        for (const [cat, cards] of map) {
            if (categories.size > 0 && !categories.has(cat)) continue;
            const active = cards.filter(c => c.rank !== CardRank.Cold);
            if (active.length === 0) { counts.cold++; continue; }
            counts.all++;
            if (active.every(c => c.rank === CardRank.Easy))  counts.review++;
            if (!active.every(c => c.rank === CardRank.Easy)) counts.normal++;
            if (active.some(c => this.#isNew(c)))             counts.new++;
            if (active.every(c => c.rank !== CardRank.Easy))  counts.hard++;
        }
        return counts;
    }

}
