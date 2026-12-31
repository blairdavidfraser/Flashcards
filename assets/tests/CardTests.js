//=============================================================================
// CardTests.js
//
//=============================================================================
import { Card } from '../scripts/Card.js';
import { CardRank } from '../scripts/CardRank.js';

describe('Card', function () {

    // Construction
    describe('constructor', function () {

        it('should initialize properties from data', function () {
            const data = {
                front: '  Front text  ',
                back: '  Back text  ',
                emoji: '  😀  ',
                category: '  test category  ',
                added: 123456789,
                lastSeen: 987654321,
                seen: 5,
                grade: 2,
                rank: CardRank.Hard,
                comment: '  Test comment  '
            };
            const c = new Card(data);
            assert.equal(c.type, 'Card', "Type should be 'Card'");
            assert.equal(c.front, 'Front text', "Front should be trimmed");
            assert.equal(c.back, 'Back text', "Back should be trimmed");
            assert.equal(c.emoji, '😀', "Emoji should be trimmed");
            assert.equal(c.category, 'test category', "Category should be trimmed");
            assert.equal(c.added, 123456789, "Added should be set");
            assert.equal(c.lastSeen, 987654321, "LastSeen should be set");
            assert.equal(c.seen, 5, "Seen should be set");
            assert.equal(c.grade, 2, "Grade should be set");
            assert.equal(c.rank, CardRank.Hard, "Rank should be set");
        });

        it('should set defaults for optional properties', function () {
            const data = { front: 'a', back: 'b' };
            const c = new Card(data);
            assert.equal(c.emoji, '', "Default emoji should be empty string");
            assert.equal(c.category, 'uncategorized', "Default category should be 'uncategorized'");
            assert.isAtLeast(c.added, Date.now() - 1000, "Added should be set to current time");
            assert.isNull(c.lastSeen, "LastSeen should be null");
            assert.equal(c.seen, 0, "Seen should be set to 0");
            assert.isNull(c.grade, "Grade should be null by default");
            assert.equal(c.rank, CardRank.Core, "Rank should default to Core");
            assert.equal(c.comment, '', "Comment should be set to empty string");
        });

        it('should trim optional fields', function () {
            const c = new Card({
                front: 'a',
                back: 'b',
                emoji: ' 😀 ',
                category: ' test ',
                comment: ' note '
            });

            assert.equal(c.emoji, '😀');
            assert.equal(c.category, 'test');
            assert.equal(c.comment, 'note');
        });

        it('should preserve provided fields', function () {
            const c = new Card({
                front: 'a',
                back: 'b',
                seen: 5,
                grade: 2.5,
                rank: CardRank.Hard,
                added: 123
            });

            assert.equal(c.seen, 5);
            assert.equal(c.grade, 2.5);
            assert.equal(c.rank, CardRank.Hard);
            assert.equal(c.added, 123);
        });

        it('should map legacy numeric level to string rank', function () {
            assert.equal(new Card({ front: 'a', back: 'b', level: -1 }).rank, CardRank.Easy);
            assert.equal(new Card({ front: 'a', back: 'b', level:  0 }).rank, CardRank.Core);
            assert.equal(new Card({ front: 'a', back: 'b', level:  1 }).rank, CardRank.Hard);
            assert.equal(new Card({ front: 'a', back: 'b', level:  2 }).rank, CardRank.Cold);
        });

        it('should map legacy penalty to grade', function () {
            const c = new Card({ front: 'a', back: 'b', penalty: 1.5 });
            assert.approximately(c.grade, 1.5, 0.0001);
        });
    });

    // Card.validate()
    describe('validate()', function () {

        it('should return true for valid card', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.isTrue(c.validate());
        });

        it('should return false for empty front', function () {
            const c = new Card({ front: '   ', back: 'b' });
            assert.isFalse(c.validate());
        });

        it('should return false for empty back', function () {
            const c = new Card({ front: 'a', back: '   ' });
            assert.isFalse(c.validate());
        });
    });

    // Card.rate()
    describe('rate()', function () {

        it('should increment seen', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(2, CardRank.Core);
            assert.equal(c.seen, 1);
        });

        it('should update lastSeen to current time', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(2, CardRank.Core);
            assert.equal(c.lastSeen, Date.now());
        });

        it('should set rank to the passed value', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(2, CardRank.Easy);
            assert.equal(c.rank, CardRank.Easy);
        });

        it('should set grade to difficulty-1 on first rating', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(3, CardRank.Core); // first rating: grade = 3-1 = 2
            assert.equal(c.grade, 2);
        });

        it('should set grade to 0 when first rating is easiest', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(1, CardRank.Core); // difficulty - 1 = 0
            assert.equal(c.grade, 0);
        });

        it('should blend grade via EMA on subsequent ratings', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(3, CardRank.Core); // first: grade = 2
            c.rate(1, CardRank.Core); // second: (0.7 * 2) + (0.3 * 0) = 1.4
            assert.approximately(c.grade, 1.4, 0.001);
        });
    });

    describe('priority()', function () {

        it('should return 1 for a new unseen card (null grade)', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.equal(c.priority(), 1); // grade defaults to 1 when null, seen = 0
        });

        it('should decrease as seen count increases', function () {
            const c1 = new Card({ front: 'a', back: 'b', seen: 0, grade: 2 });
            const c2 = new Card({ front: 'a', back: 'b', seen: 4, grade: 2 });
            assert.isAbove(c1.priority(), c2.priority());
        });

        it('should scale with grade', function () {
            const easy = new Card({ front: 'a', back: 'b', seen: 0, grade: 1 });
            const hard = new Card({ front: 'a', back: 'b', seen: 0, grade: 3 });
            assert.isAbove(hard.priority(), easy.priority());
        });

        it('should use grade=1 default when grade is null', function () {
            const c = new Card({ front: 'a', back: 'b', seen: 4 }); // priority = 1/(1+0.8) ≈ 0.556
            assert.approximately(c.priority(), 1 / 1.8, 0.001);
        });

    });

    describe('matches()', function () {

        it('should match normal always when rank is Core', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Core });
            assert.isTrue(c.matches('normal'));
        });

        it('should match rank is new when seen < 3', function () {
            const c = new Card({ front: 'a', back: 'b', seen: 2 });
            assert.isTrue(c.matches('new'));
        });

        it('should match rank is new when recent (even if seen plenty)', function () {
            const time = Date.now() - (86400000 * 2);
            const c = new Card({ front: 'a', back: 'b', seen: 10, added: time });
            assert.isTrue(c.matches('new'));
        });

        it('should match rank is new when seen little (even if old)', function () {
            const time = Date.now() - (86400000 * 10);
            const c = new Card({ front: 'a', back: 'b', seen: 1, added: time });
            assert.isTrue(c.matches('new'));
        });

        it('should not match rank is new when old and seen plenty', function () {
            const time = Date.now() - (86400000 * 10);
            const c = new Card({ front: 'a', back: 'b', seen: 10, added: time });
            assert.isFalse(c.matches('new'));
        });

        it('should match rank is hard when rank is Hard', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Hard });
            assert.isTrue(c.matches('hard'));
        });

        it('should match rank is review when rank is Easy', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Easy });
            assert.isTrue(c.matches('review'));
        });

        it('should match rank is cold when rank is Cold', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Cold });
            assert.isTrue(c.matches('cold'));
        });

        it('should not match all when cold', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Cold });
            assert.isFalse(c.matches('all'));
        });

        it('should not match new when cold', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Cold, seen: 0 });
            assert.isFalse(c.matches('new'));
        });

        it('should return false if rank is invalid', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Core });
            assert.isFalse(c.matches('unknown'));
        });

    });

    describe('summary()', function () {

        it('should return a string', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.isString(c.summary());
        });

        it('should include "never" for an unseen card', function () {
            const c = new Card({ front: 'a', back: 'b' });
            assert.include(c.summary(), 'never');
        });

        it('should include the rank name', function () {
            const c = new Card({ front: 'a', back: 'b', rank: CardRank.Hard });
            assert.include(c.summary(), 'Hard');
        });

        it('should include a date after being rated', function () {
            const c = new Card({ front: 'a', back: 'b' });
            c.rate(2, CardRank.Core);
            const today = new Date().toISOString().slice(0, 10);
            assert.include(c.summary(), today);
        });

    });
});
