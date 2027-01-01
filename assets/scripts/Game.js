//=============================================================================
// Game.js
//
// Manages a study session. Thin stateful class: holds mutable state and
// delegates card selection, deck selection, and scoring to pure modules.
//=============================================================================
import { Card } from "./Card.js"
import { CardRank } from "./CardRank.js"
import { gradeCard } from "./CardScoring.js"
import { RandomByGrade, RandomUniform, Ordered } from "./CardSelection.js"
import { ByRank, ByCustom, ByCategory } from "./DeckSelection.js"
import { GRADE_STRUGGLE_THRESHOLD, GRADE_MAX_HARD_ADDITIONS, ICE_DELAY_DAYS, RECENCY_EXCLUSION_SIZE } from "./GlobalParameters.js"

export class Game {
    #dataset = [];
    #deck = [new Card({ front: "Select a deck to begin.", back: "Select a deck to begin." })];
    #enabled = null;
    #recent = [];
    #rank = 'normal';
    #cardSelector = 'grade'; // 'grade' | 'uniform'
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

    setPreset(preset) {
        this.#conversationMode = (preset === 'RecallSequential');
        this.#conversationQueue = [];
        switch (preset) {
            case 'RecallCore':        this.#rank = 'normal'; this.#cardSelector = 'grade';   this.direction = 'recall';      break;
            case 'RecallReview':      this.#rank = 'review'; this.#cardSelector = 'grade';   this.direction = 'recall';      break;
            case 'RecognitionReview': this.#rank = 'review'; this.#cardSelector = 'uniform'; this.direction = 'recognition'; break;
            case 'RecallSequential':  this.#rank = 'normal'; this.#cardSelector = 'grade';   this.direction = 'recall';      break;
        }
        this.#enabled = null;
    }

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
        if (!this.#cardMatchesRank(card, this.#rank)) this.removeEnabled(card);
    }

    #cardMatchesRank(card, rank) {
        switch (rank) {
            case 'hard':   return card.rank === CardRank.Hard;
            case 'review': return card.rank === CardRank.Easy;
            case 'normal': return card.rank === CardRank.Core;
            case 'all':    return card.rank !== CardRank.Cold;
            case 'new':    return this.#isNew(card);
            default:       return false;
        }
    }

    #isNew(card) {
        return (card.rank === CardRank.Hard || card.rank === CardRank.Core) &&
            (card.seen < 3 || card.added >= Date.now() - ICE_DELAY_DAYS * 24 * 60 * 60 * 1000);
    }

    #initialize() {
        const { categories, onlyFavourites } = this.configuration;
        const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;

        switch (this.#rank) {
            case 'review':
                this.#enabled = ByRank(deck, { ranks: [CardRank.Easy], categories });
                break;
            case 'normal':
                this.#enabled = ByCustom(deck, { categories });
                break;
            case 'all':
                this.#enabled = ByRank(deck, { ranks: null, categories });
                break;
            default:
                this.#enabled = ByRank(deck, { ranks: null, categories })
                    .filter(c => this.#cardMatchesRank(c, this.#rank));
                break;
        }
        this.logger?.log(`Game.#initialize: ${this.#enabled.length} cards.`);
    }

    #pickCard() {
        if (this.#conversationMode) {
            if (this.#conversationQueue.length === 0) {
                this.#conversationQueue = ByCategory(this.#deck, {
                    ranks: this.#rank === 'review' ? [CardRank.Easy]
                         : this.#rank === 'all'   ? null
                         :                          [CardRank.Core],
                    categories: this.configuration.categories
                });
                this.logger?.log(`Game.#pickCard: new conversation, ${this.#conversationQueue.length} cards.`);
            }
            const card = Ordered(this.#conversationQueue);
            if (card) this.#conversationQueue.shift();
            return card;
        }

        if (this.#enabled == null) this.#initialize();
        const card = this.#cardSelector === 'uniform'
            ? RandomUniform(this.#enabled, new Set(this.#recent))
            : RandomByGrade(this.#enabled, new Set(this.#recent));
        if (card) {
            this.#recent.push(card);
            if (this.#recent.length > this.configuration.recency) this.#recent.shift();
        }
        return card;
    }

    rankCounts() {
        if (this.#conversationMode) return this.#conversationRankCounts();
        const { categories, onlyFavourites } = this.configuration;
        const now = Date.now();
        const deck = onlyFavourites ? this.#deck.filter(c => c.favourite === true) : this.#deck;

        // Count Cold cards separately since ByRank excludes them.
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
        if (this.#conversationMode) recallSequential = this.#conversationRankCounts().all;

        return {
            recallCore: hardCapped.concat(normalCards).length,
            easyCards,
            recallSequential,
        };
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
