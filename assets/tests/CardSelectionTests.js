//=============================================================================
// CardSelectionTests.js
//
//=============================================================================
import { Card } from '../scripts/Card.js';
import { CardRank } from '../scripts/CardRank.js';
import { RandomByGrade, RandomUniform, Ordered } from '../scripts/CardSelection.js';

function makeCard(overrides = {}) {
    return new Card({ front: 'x', back: 'y', rank: CardRank.Core, ...overrides });
}

describe('CardSelection', function () {

    // Ordered()
    describe('Ordered()', function () {

        it('returns the first card', function () {
            const cards = [makeCard({ front: 'a' }), makeCard({ front: 'b' })];
            assert.strictEqual(Ordered(cards), cards[0]);
        });

        it('returns null for empty list', function () {
            assert.isNull(Ordered([]));
        });

    });

    // RandomUniform()
    describe('RandomUniform()', function () {

        it('returns null for empty list', function () {
            assert.isNull(RandomUniform([]));
        });

        it('returns the only card when list has one element', function () {
            const cards = [makeCard()];
            assert.strictEqual(RandomUniform(cards), cards[0]);
        });

        it('excludes recently used cards when alternatives exist', function () {
            const a = makeCard({ front: 'a' });
            const b = makeCard({ front: 'b' });
            const cards = [a, b];
            const recent = new Set([a]);
            for (let i = 0; i < 20; i++) {
                assert.strictEqual(RandomUniform(cards, recent), b);
            }
        });

        it('falls back to all cards when everything is recent', function () {
            const cards = [makeCard()];
            const recent = new Set(cards);
            assert.strictEqual(RandomUniform(cards, recent), cards[0]);
        });

    });

    // RandomByGrade()
    describe('RandomByGrade()', function () {

        it('returns null for empty list', function () {
            assert.isNull(RandomByGrade([]));
        });

        it('returns the only card when list has one element', function () {
            const cards = [makeCard()];
            assert.strictEqual(RandomByGrade(cards), cards[0]);
        });

        it('excludes recently used cards when alternatives exist', function () {
            const a = makeCard({ front: 'a' });
            const b = makeCard({ front: 'b' });
            const cards = [a, b];
            const recent = new Set([a]);
            for (let i = 0; i < 20; i++) {
                assert.strictEqual(RandomByGrade(cards, recent), b);
            }
        });

        it('favours cards with higher grade', function () {
            const low  = makeCard({ front: 'low',  grade: 0.1, seen: 0 });
            const high = makeCard({ front: 'high', grade: 3.0, seen: 0 });
            const counts = { low: 0, high: 0 };
            for (let i = 0; i < 200; i++) {
                const picked = RandomByGrade([low, high]);
                counts[picked.front]++;
            }
            assert.isAbove(counts.high, counts.low, 'high-grade card should be picked more often');
        });

        it('treats null grade as priority 1', function () {
            const c = makeCard({ grade: null, seen: 0 });
            // priority = 1 / (1 + 0) = 1
            assert.strictEqual(RandomByGrade([c]), c);
        });

    });

});
