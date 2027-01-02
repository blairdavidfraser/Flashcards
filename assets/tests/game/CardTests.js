//=============================================================================
// CardTests.js
//
//=============================================================================
import { Card } from '../../scripts/game/Card.js';
import { CardRank } from '../../scripts/game/CardRank.js';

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

});
