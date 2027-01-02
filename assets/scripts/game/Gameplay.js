//=============================================================================
// Gameplay.js
//
// Coordinates gameplay: wraps Game with persistence and daily-log recording.
// The UI-facing API for all study actions.
//
// setPreset() lives here because it knows which preset names map to which
// combinations of deck selector, card selector, and eviction predicate.
// Game.js knows nothing about preset names.
//=============================================================================
import { Card } from "./Card.js"
import { CardRank } from "./CardRank.js"
import { Game } from "./Game.js"
import { Persistence } from "../data/Persistence.js"
import { DailyLog } from "../data/DailyLog.js"
import { RandomByGrade, RandomUniform, Ordered } from "./CardSelection.js"
import { ByRank, ByCustom, ByCategory } from "./DeckSelection.js"

export class Gameplay {

    constructor(logger = null) {
        this.logger = logger;
        this.game = new Game(null, null, logger);
        this.timeout = 0; // seconds between auto-flip and auto-advance; 0 = off
    }

    get name() { return this.game.name; }
    set name(v) { this.game.name = v; }

    get language() { return this.game.language; }
    set language(v) { this.game.language = v; }

    get direction() { return this.game.direction; }
    set direction(v) { this.game.direction = v; }

    get sound() { return this.game.configuration.sound; }
    set sound(v) { this.game.configuration.sound = v; }

    get categories() { return this.game.configuration.categories; }
    set categories(v) { this.game.configuration.categories = v; }

    get onlyFavourites() { return this.game.configuration.onlyFavourites; }
    set onlyFavourites(v) { this.game.configuration.onlyFavourites = v; }

    get conversationMode() { return this.game.conversationMode; }

    get cards() { return this.game.dataset.filter(item => item instanceof Card); }

    get state() { return this.game.state; }


    load() {
        this.game.dataset = new Persistence(this.name, this.language, this.logger).loadDataset();
        const counts = {};
        this.cards.forEach(card => {
            const cat = card.category || "Uncategorized";
            counts[cat] = (counts[cat] || 0) + 1;
        });
        const categories = Object.keys(counts).sort();
        this.categories = new Set(categories);
        return { counts, categories };
    }

    setPreset(preset) {
        switch (preset) {
            case 'RecallCore':
                this.game.deckSelector = (deck, opts) => ByCustom(deck, opts);
                this.game.cardSelector = RandomByGrade;
                this.game.retainCard   = (card) => card.rank === CardRank.Core;
                this.game.direction    = 'recall';
                break;
            case 'RecallReview':
                this.game.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Easy] });
                this.game.cardSelector = RandomByGrade;
                this.game.retainCard   = (card) => card.rank === CardRank.Easy;
                this.game.direction    = 'recall';
                break;
            case 'RecognitionReview':
                this.game.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Easy] });
                this.game.cardSelector = RandomUniform;
                this.game.retainCard   = (card) => card.rank === CardRank.Easy;
                this.game.direction    = 'recognition';
                break;
            case 'RecallSequential':
                this.game.deckSelector = (deck, opts) => ByCategory(deck, { ...opts, ranks: [CardRank.Core] });
                this.game.cardSelector = Ordered;
                this.game.retainCard   = null;
                this.game.direction    = 'recall';
                break;
        }
        this.logger?.log(`Gameplay.setPreset: preset='${preset}', direction='${this.direction}'.`);
    }

    save() {
        new Persistence(this.name, this.language, this.logger).saveDataset(this.game.dataset);
    }

    draw() {
        this.game.draw();
        this.logger?.log(`Gameplay.draw: question='${this.state.questionSpeech}', answer='${this.state.answerSpeech}'.`);
    }

    reveal() {
        this.logger?.log(`Gameplay.reveal (${this.state.direction}) answer='${this.state.answerText}', speech='${this.state.answerSpeech}'.`);
        if (this.state.direction === 'recognition') {
            DailyLog.record(this.name, this.language, 'recognition');
        }
    }

    markCold() {
        const card = this.game.state.card;
        if (!card) return;
        card.rank = CardRank.Cold;
        card.grade = null;
        this.game.removeEnabled(card);
        this.save();
    }

    grade(difficulty, rank) {
        this.game.grade(difficulty, rank);
        this.save();
        if (this.state.direction === 'recall' || this.state.direction === 'shuffle') {
            DailyLog.record(this.name, this.language, 'recall');
        }
    }

    rankCounts() { return this.game.rankCounts(); }
    presetCounts() { return this.game.presetCounts(); }
    deckSummary() { return this.game.deckSummary(); }

    end() {
        this.logger?.log(`Gameplay.end`);
        this.save();
    }

}
