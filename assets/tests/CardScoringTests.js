//=============================================================================
// CardScoringTests.js
//
//=============================================================================
import { Card } from '../scripts/Card.js';
import { CardRank } from '../scripts/CardRank.js';
import { gradeCard, gradeLabel, rankLabel, cardSummary } from '../scripts/CardScoring.js';

describe('CardScoring', function () {

    // gradeCard()
    describe('gradeCard()', function () {

        it('increments seen', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 2, CardRank.Core);
            assert.equal(c.seen, 1);
        });

        it('updates lastSeen to current time', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 2, CardRank.Core);
            assert.approximately(c.lastSeen, Date.now(), 50);
        });

        it('sets rank to the passed value', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 2, CardRank.Easy);
            assert.equal(c.rank, CardRank.Easy);
        });

        it('sets grade to difficulty-1 on first rating', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 3, CardRank.Core); // grade = 3-1 = 2
            assert.equal(c.grade, 2);
        });

        it('sets grade to 0 when first rating is easiest', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 1, CardRank.Core); // difficulty - 1 = 0
            assert.equal(c.grade, 0);
        });

        it('blends grade via EMA on subsequent ratings', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 3, CardRank.Core); // first: grade = 2
            gradeCard(c, 1, CardRank.Core); // second: (0.7 * 2) + (0.3 * 0) = 1.4
            assert.approximately(c.grade, 1.4, 0.001);
        });

        it('sets added to future timestamp when difficulty is 4 (ice)', function () {
            const c = new Card({ front: 'a', back: 'b' });
            const before = Date.now();
            gradeCard(c, 4, CardRank.Cold);
            assert.isAbove(c.added, before + 1000);
        });

    });

    // gradeLabel()
    describe('gradeLabel()', function () {

        it('returns "—" for null grade', function () {
            assert.equal(gradeLabel(null), '—');
        });

        it('formats grade to 2 decimal places', function () {
            assert.equal(gradeLabel(1.5), '1.50');
        });

        it('formats zero', function () {
            assert.equal(gradeLabel(0), '0.00');
        });

    });

    // rankLabel()
    describe('rankLabel()', function () {

        it('returns the rank string', function () {
            assert.equal(rankLabel(CardRank.Hard), 'Hard');
        });

        it('returns "—" for null', function () {
            assert.equal(rankLabel(null), '—');
        });

    });

    // cardSummary()
    describe('cardSummary()', function () {

        it('returns a string', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.isString(cardSummary(c));
        });

        it('includes "never" for an unseen card', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.include(cardSummary(c), 'never');
        });

        it('includes the rank name', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Hard });
            assert.include(cardSummary(c), 'Hard');
        });

        it('includes a date after being graded', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 2, CardRank.Core);
            const today = new Date().toISOString().slice(0, 10);
            assert.include(cardSummary(c), today);
        });

    });

});
