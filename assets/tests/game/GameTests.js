//=============================================================================
// GameTests.js
//
//=============================================================================
import { Card } from "../../scripts/game/Card.js"
import { CardRank } from "../../scripts/game/CardRank.js"
import { Game } from "../../scripts/game/Game.js"
import { ByRank } from "../../scripts/game/DeckSelection.js"

describe('Game', function () {

    let originalRandom;
    beforeAll(function () { originalRandom = Math.random; });
    afterAll(function () { Math.random = originalRandom; });

    function makeCard(overrides = {}) {
        // level is accepted for backward-compat; prefer rank for new tests
        return new Card({
            front: 'hola', back: 'hello', emoji: '👋',
            category: 'test', rank: CardRank.Core, seen: 0,
            comment: 'a note', ...overrides
        });
    }

    function freshGame() {
        const g = new Game('Test', 'Spanish');
        g.direction = 'recall';
        return g;
    }

    // =========================================================================
    describe('constructor', function () {

        it('defaults direction to recall', function () {
            assert.equal(new Game().direction, 'recall');
        });

        it('initializes state.card to null', function () {
            assert.isNull(new Game().state.card);
        });

        it('defaults sound.foreign to true and sound.native to false', function () {
            const g = new Game();
            assert.isTrue(g.configuration.sound.foreign);
            assert.isFalse(g.configuration.sound.native);
        });

        it('initializes categories as an empty Set', function () {
            assert.equal(new Game().configuration.categories.size, 0);
        });

    });

    // =========================================================================
    describe('dataset setter', function () {

        it('stores items accessible via getter', function () {
            const g = freshGame();
            const cards = [makeCard()];
            g.dataset = cards;
            assert.strictEqual(g.dataset, cards);
        });

        it('excludes Comments from the playable deck', function () {
            const g = freshGame();
            g.dataset = [{ type: 'Comment', value: '# header' }, makeCard()];
            g.draw();
            assert.equal(g.state.card.front, 'hola');
        });

        it('resets the enabled list so a deckSelector change takes effect', function () {
            // Hard selector with only a Core card → fallback drawn
            const g = freshGame();
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Hard] });
            g.dataset = [makeCard({ rank: CardRank.Core })];
            g.draw();
            assert.include(g.state.card.front, 'Please');

            // reassigning dataset resets #enabled; switching selector now works
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Core] });
            g.dataset = [makeCard({ rank: CardRank.Core })];
            g.draw();
            assert.equal(g.state.card.front, 'hola');
        });

    });

    // =========================================================================
    describe('draw() — recall', function () {

        let g;
        beforeEach(function () {
            g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recall';
            g.draw();
        });

        it('sets questionText to the native (back) side', function () {
            assert.equal(g.state.questionText, 'hello');
        });

        it('sets questionLanguage to English', function () {
            assert.equal(g.state.questionLanguage, 'English');
        });

        it('sets answerText to the foreign (front) side', function () {
            assert.equal(g.state.answerText, 'hola');
        });

        it('sets answerLanguage to the game language', function () {
            assert.equal(g.state.answerLanguage, 'Spanish');
        });

        it('shows emoji at question time', function () {
            assert.equal(g.state.questionEmoji, '👋');
        });

        it('shows emoji at answer time', function () {
            assert.equal(g.state.answerEmoji, '👋');
        });

        it('sets answerComment from the card', function () {
            assert.equal(g.state.answerComment, 'a note');
        });

    });

    // =========================================================================
    describe('draw() — recognition', function () {

        let g;
        beforeEach(function () {
            g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recognition';
            g.draw();
        });

        it('sets questionText to the foreign (front) side', function () {
            assert.equal(g.state.questionText, 'hola');
        });

        it('sets questionLanguage to the game language', function () {
            assert.equal(g.state.questionLanguage, 'Spanish');
        });

        it('sets answerText to the native (back) side', function () {
            assert.equal(g.state.answerText, 'hello');
        });

        it('sets answerLanguage to English', function () {
            assert.equal(g.state.answerLanguage, 'English');
        });

        it('hides emoji at question time', function () {
            assert.equal(g.state.questionEmoji, '');
        });

        it('reveals emoji at answer time', function () {
            assert.equal(g.state.answerEmoji, '👋');
        });

    });

    // =========================================================================
    describe('draw() — shuffle', function () {

        it('resolves direction to recall or recognition, never shuffle', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'shuffle';
            for (let i = 0; i < 20; i++) {
                g.draw();
                assert.include(['recall', 'recognition'], g.state.direction);
            }
        });

    });

    // =========================================================================
    describe('draw() — sound', function () {

        it('sets questionSpeech to foreign text when sound.foreign is on (recognition)', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recognition';
            g.configuration.sound.foreign = true;
            g.draw();
            assert.equal(g.state.questionSpeech, 'hola');
        });

        it('sets questionSpeech to null when sound.foreign is off (recognition)', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recognition';
            g.configuration.sound.foreign = false;
            g.draw();
            assert.isNull(g.state.questionSpeech);
        });

        it('sets answerSpeech to native text when sound.native is on (recognition)', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recognition';
            g.configuration.sound.native = true;
            g.draw();
            assert.equal(g.state.answerSpeech, 'hello');
        });

        it('sets answerSpeech to foreign text when sound.foreign is on (recall)', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recall';
            g.configuration.sound.foreign = true;
            g.draw();
            assert.equal(g.state.answerSpeech, 'hola');
        });

        it('sets questionSpeech to null when sound.native is off (recall)', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.direction = 'recall';
            g.configuration.sound.native = false;
            g.draw();
            assert.isNull(g.state.questionSpeech);
        });

    });

    // =========================================================================
    describe('draw() — fallback', function () {

        it('draws a fallback card when no cards match the deck selector', function () {
            const g = freshGame();
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Hard] });
            g.dataset = [makeCard({ rank: CardRank.Core })]; // no Hard cards
            g.draw();
            assert.include(g.state.card.front, 'Please');
        });

    });

    // =========================================================================
    describe('grade()', function () {

        it('increments seen on the current card', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.draw();
            g.grade(2, CardRank.Core);
            assert.equal(g.state.card.seen, 1);
        });

        it('does nothing if state.card is null', function () {
            const g = freshGame();
            assert.doesNotThrow(() => g.grade(2, CardRank.Core));
        });

    });

    // =========================================================================
    describe('category filtering', function () {

        it('draws only cards from the selected category', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'hola',    back: 'hello',   category: 'A' }),
                makeCard({ front: 'bonjour', back: 'hello',   category: 'B' })
            ];
            g.configuration.categories = new Set(['A']);
            for (let i = 0; i < 10; i++) {
                g.draw();
                assert.equal(g.state.card.category, 'A');
            }
        });

        it('draws from all categories when the categories set is empty', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'hola',    back: 'hello',   category: 'A' }),
                makeCard({ front: 'bonjour', back: 'hello',   category: 'B' })
            ];
            // default empty set → no filter applied
            const seen = new Set();
            for (let i = 0; i < 20; i++) {
                g.draw();
                seen.add(g.state.card.category);
            }
            assert.isTrue(seen.has('A') && seen.has('B'));
        });

    });

    // =========================================================================
    describe('deckSelector filtering', function () {

        it('draws only Hard cards when deckSelector targets Hard', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'normal', back: 'normal', rank: CardRank.Core }),
                makeCard({ front: 'hard',   back: 'hard',   rank: CardRank.Hard })
            ];
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Hard] });
            for (let i = 0; i < 5; i++) {
                g.draw();
                assert.equal(g.state.card.front, 'hard');
            }
        });

        it('draws only Easy cards when deckSelector targets Easy', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'normal', back: 'normal', rank: CardRank.Core }),
                makeCard({ front: 'review', back: 'review', rank: CardRank.Easy })
            ];
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Easy] });
            for (let i = 0; i < 5; i++) {
                g.draw();
                assert.equal(g.state.card.front, 'review');
            }
        });

        it('excludes Easy cards from the default (RecallCore) deck selector', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'normal', back: 'normal', rank: CardRank.Core }),
                makeCard({ front: 'review', back: 'review', rank: CardRank.Easy })
            ];
            for (let i = 0; i < 10; i++) {
                g.draw();
                assert.notEqual(g.state.card.front, 'review');
            }
        });

        it('never draws Cold cards', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'normal', back: 'normal', rank: CardRank.Core }),
                makeCard({ front: 'cold',   back: 'cold',   rank: CardRank.Cold })
            ];
            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: null });
            for (let i = 0; i < 10; i++) {
                g.draw();
                assert.notEqual(g.state.card.front, 'cold');
            }
        });

        it('re-initializes enabled list when deckSelector changes after a draw', function () {
            const g = freshGame();
            g.dataset = [makeCard({ front: 'normal', back: 'normal', rank: CardRank.Core })];
            g.draw();
            assert.equal(g.state.card.front, 'normal');

            g.deckSelector = (deck, opts) => ByRank(deck, { ...opts, ranks: [CardRank.Hard] }); // no Hard cards
            g.draw();
            assert.include(g.state.card.front, 'Please');
        });

    });

    // =========================================================================
    describe('rankCounts()', function () {

        it('counts all non-Cold cards in all', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ rank: CardRank.Core }),
                makeCard({ rank: CardRank.Hard }),
                makeCard({ rank: CardRank.Easy }),
                makeCard({ rank: CardRank.Cold })
            ];
            const c = g.rankCounts();
            assert.equal(c.all, 3);
            assert.equal(c.cold, 1);
        });

        it('counts normal cards (Core, excludes Easy)', function () {
            const g = freshGame();
            g.dataset = [makeCard({ rank: CardRank.Core }), makeCard({ rank: CardRank.Easy })];
            const c = g.rankCounts();
            assert.equal(c.normal, 1);
        });

        it('counts new cards (seen < 3 and recently added)', function () {
            const g = freshGame();
            g.dataset = [makeCard({ seen: 0 }), makeCard({ seen: 0 })];
            assert.equal(g.rankCounts().new, 2);
        });

        it('counts hard cards (rank Hard)', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ rank: CardRank.Hard }),
                makeCard({ rank: CardRank.Hard }),
                makeCard({ rank: CardRank.Core })
            ];
            assert.equal(g.rankCounts().hard, 2);
        });

        it('counts review cards (rank Easy)', function () {
            const g = freshGame();
            g.dataset = [makeCard({ rank: CardRank.Easy }), makeCard({ rank: CardRank.Core })];
            assert.equal(g.rankCounts().review, 1);
        });

        it('caps hard cards in normal count at 10', function () {
            const g = freshGame();
            g.dataset = Array.from({ length: 15 }, () => makeCard({ rank: CardRank.Hard }));
            assert.equal(g.rankCounts().normal, 10);
        });

        it('returns the true review count uncapped', function () {
            const g = freshGame();
            g.dataset = Array.from({ length: 120 }, (_, i) =>
                makeCard({ front: `f${i}`, back: `b${i}`, rank: CardRank.Easy })
            );
            assert.equal(g.rankCounts().review, 120);
        });

        it('respects category filter', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'a', back: 'a', category: 'A' }),
                makeCard({ front: 'b', back: 'b', category: 'B' })
            ];
            g.configuration.categories = new Set(['A']);
            assert.equal(g.rankCounts().all, 1);
        });

        it('respects onlyFavourites filter', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'a', back: 'a', favourite: true }),
                makeCard({ front: 'b', back: 'b', favourite: false })
            ];
            g.configuration.onlyFavourites = true;
            assert.equal(g.rankCounts().all, 1);
        });

        it('excludes future cards (added > now)', function () {
            const g = freshGame();
            g.dataset = [
                makeCard({ front: 'a', back: 'a', added: Date.now() - 1000 }),
                makeCard({ front: 'b', back: 'b', added: Date.now() + 999999 })
            ];
            assert.equal(g.rankCounts().all, 1);
        });

    });

    // =========================================================================
    describe('recent exclusion', function () {

        it('does not draw the same card twice in a row when alternatives exist', function () {
            const g = freshGame();
            g.configuration.recency = 1;
            g.dataset = [
                makeCard({ front: 'card-a', back: 'a' }),
                makeCard({ front: 'card-b', back: 'b' })
            ];
            g.draw();
            const first = g.state.card.front;
            g.draw();
            assert.notEqual(g.state.card.front, first);
        });

        it('falls back to the only card when everything is recent', function () {
            const g = freshGame();
            g.dataset = [makeCard()];
            g.draw();
            assert.doesNotThrow(() => g.draw());
            assert.equal(g.state.card.front, 'hola');
        });

    });

});
