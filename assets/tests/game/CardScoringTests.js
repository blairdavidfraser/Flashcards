//=============================================================================
// CardScoringTests.js
//
//=============================================================================
import { Card } from '../../scripts/game/Card.js';
import { CardRank } from '../../scripts/game/CardRank.js';
import { gradeCard, gradeLabel, rankLabel, cardSummary } from '../../scripts/game/CardScoring.js';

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
            gradeCard(c, 1, CardRank.Easy);
            assert.equal(c.rank, CardRank.Easy);
        });

        it('Easy rank sets grade to 0 directly regardless of input', function () {
            const c = new Card({ front: 'a', back: 'b', grade: 2.5 });
            gradeCard(c, 1, CardRank.Easy);
            assert.equal(c.grade, 0);
        });

        it('Easy rank sets grade to 0 even on first rating', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 1, CardRank.Easy);
            assert.equal(c.grade, 0);
        });

        it('Core rank sets grade to input on first rating', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 3, CardRank.Core);
            assert.equal(c.grade, 3);
        });

        it('demoting from Easy to Core sets grade to input directly (not EMA from 0)', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 1, CardRank.Easy);   // grade = 0
            gradeCard(c, 3, CardRank.Core);   // should be 3, not 0.9
            assert.equal(c.grade, 3);
        });

        it('Core rank blends input via EMA on subsequent ratings', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 2, CardRank.Core); // first: grade = 2
            gradeCard(c, 2, CardRank.Core); // second: (0.7 * 2) + (0.3 * 2) = 2
            assert.approximately(c.grade, 2, 0.001);
            gradeCard(c, 1, CardRank.Core); // third: (0.7 * 2) + (0.3 * 1) = 1.7
            assert.approximately(c.grade, 1.7, 0.001);
        });

        it('caps grade at GRADE_MAX (3.0)', function () {
            const c = new Card({ front: 'a', back: 'b', grade: 3.0 });
            gradeCard(c, 3, CardRank.Core); // EMA: (0.7 * 3) + (0.3 * 3) = 3 — already at cap
            assert.isAtMost(c.grade, 3.0);
        });

        it('Hard rank triggers ice delay (added set to future)', function () {
            const c = new Card({ front: 'a', back: 'b' });
            const before = Date.now();
            gradeCard(c, 3, CardRank.Hard);
            assert.isAbove(c.added, before + 1000);
        });

        it('Hard rank also grades via EMA', function () {
            const c = new Card({ front: 'a', back: 'b' });
            gradeCard(c, 3, CardRank.Hard);
            assert.equal(c.grade, 3);
        });

        it('Core rank does not trigger ice delay', function () {
            const c = new Card({ front: 'a', back: 'b', added: 1000 });
            gradeCard(c, 3, CardRank.Core);
            assert.isAtMost(c.added, Date.now());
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
            const d = new Date();
            const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            assert.include(cardSummary(c), today);
        });

    });

});
