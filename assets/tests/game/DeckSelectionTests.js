//=============================================================================
// DeckSelectionTests.js
//
//=============================================================================
import { Card } from '../../scripts/game/Card.js';
import { CardRank } from '../../scripts/game/CardRank.js';
import { ByRank, ByCustom, ByCategory } from '../../scripts/game/DeckSelection.js';

const NOW = Date.now();

function makeCard(overrides = {}) {
    return new Card({ front: 'x', back: 'y', rank: CardRank.Core, added: NOW - 1000, ...overrides });
}

describe('DeckSelection', function () {

    // ByRank()
    describe('ByRank()', function () {

        it('excludes Cold cards', function () {
            const cards = [makeCard({ rank: CardRank.Core }), makeCard({ rank: CardRank.Cold })];
            assert.equal(ByRank(cards).length, 1);
        });

        it('excludes future-dated cards', function () {
            const cards = [makeCard(), makeCard({ added: NOW + 99999 })];
            assert.equal(ByRank(cards).length, 1);
        });

        it('filters by ranks array', function () {
            const cards = [
                makeCard({ rank: CardRank.Core }),
                makeCard({ rank: CardRank.Hard }),
                makeCard({ rank: CardRank.Easy })
            ];
            const result = ByRank(cards, { ranks: [CardRank.Hard] });
            assert.equal(result.length, 1);
            assert.equal(result[0].rank, CardRank.Hard);
        });

        it('returns all non-Cold when ranks is null', function () {
            const cards = [
                makeCard({ rank: CardRank.Core }),
                makeCard({ rank: CardRank.Hard }),
                makeCard({ rank: CardRank.Cold })
            ];
            assert.equal(ByRank(cards, { ranks: null }).length, 2);
        });

        it('filters by categories', function () {
            const cards = [
                makeCard({ front: 'a', category: 'A' }),
                makeCard({ front: 'b', category: 'B' })
            ];
            const result = ByRank(cards, { categories: new Set(['A']) });
            assert.equal(result.length, 1);
            assert.equal(result[0].front, 'a');
        });

        it('returns both cards (order randomized by Fisher-Yates)', function () {
            const old = makeCard({ front: 'old', lastSeen: 1000 });
            const recent = makeCard({ front: 'recent', lastSeen: 9000 });
            const result = ByRank([recent, old]);
            assert.equal(result.length, 2);
            assert.isTrue(result.some(c => c.front === 'old') && result.some(c => c.front === 'recent'));
        });

    });

    // ByCustom()
    describe('ByCustom()', function () {

        it('includes Core cards', function () {
            const cards = [makeCard({ rank: CardRank.Core })];
            assert.equal(ByCustom(cards).length, 1);
        });

        it('excludes Easy cards', function () {
            const cards = [makeCard({ rank: CardRank.Easy })];
            assert.equal(ByCustom(cards).length, 0);
        });

        it('adds Hard cards up to the cap', function () {
            const cards = Array.from({ length: 15 }, () => makeCard({ rank: CardRank.Hard }));
            assert.equal(ByCustom(cards).length, 10);
        });

        it('reduces Hard additions when Core cards are struggling', function () {
            // 5 struggling Core cards → hard cap = max(0, 10-5) = 5
            const cores = Array.from({ length: 5 }, () => makeCard({ rank: CardRank.Core, grade: null }));
            const hards = Array.from({ length: 10 }, () => makeCard({ rank: CardRank.Hard }));
            const result = ByCustom([...cores, ...hards]);
            assert.equal(result.filter(c => c.rank === CardRank.Hard).length, 5);
        });

    });

    // ByCategory()
    describe('ByCategory()', function () {

        it('returns one group of cards', function () {
            const cards = [
                makeCard({ front: 'a', category: 'Greetings' }),
                makeCard({ front: 'b', category: 'Greetings' }),
                makeCard({ front: 'c', category: 'Food' })
            ];
            const result = ByCategory(cards, { now: NOW });
            assert.isAbove(result.length, 0);
            const cat = result[0].category;
            assert.isTrue(result.every(c => c.category === cat));
        });

        it('returns empty array when no eligible groups', function () {
            const cards = [makeCard({ rank: CardRank.Cold })];
            assert.equal(ByCategory(cards, { now: NOW }).length, 0);
        });

        it('in review mode, picks only all-Easy groups', function () {
            const easyGroup = [
                makeCard({ front: 'a', category: 'EasyGroup', rank: CardRank.Easy }),
                makeCard({ front: 'b', category: 'EasyGroup', rank: CardRank.Easy })
            ];
            const mixedGroup = [
                makeCard({ front: 'c', category: 'MixedGroup', rank: CardRank.Core }),
                makeCard({ front: 'd', category: 'MixedGroup', rank: CardRank.Easy })
            ];
            const cards = [...easyGroup, ...mixedGroup];
            for (let i = 0; i < 10; i++) {
                const result = ByCategory(cards, { ranks: [CardRank.Easy], now: NOW });
                assert.isTrue(result.every(c => c.category === 'EasyGroup'));
            }
        });

        it('in normal mode, skips all-Easy groups', function () {
            const easyGroup = [
                makeCard({ front: 'a', category: 'EasyGroup', rank: CardRank.Easy }),
                makeCard({ front: 'b', category: 'EasyGroup', rank: CardRank.Easy })
            ];
            const normalGroup = [
                makeCard({ front: 'c', category: 'NormalGroup', rank: CardRank.Core })
            ];
            const cards = [...easyGroup, ...normalGroup];
            for (let i = 0; i < 10; i++) {
                const result = ByCategory(cards, { ranks: [CardRank.Core], now: NOW });
                assert.isTrue(result.every(c => c.category === 'NormalGroup'));
            }
        });

        it('in all mode (ranks=null), picks any non-Cold group', function () {
            const cards = [
                makeCard({ front: 'a', category: 'A', rank: CardRank.Easy }),
                makeCard({ front: 'b', category: 'B', rank: CardRank.Core })
            ];
            const seen = new Set();
            for (let i = 0; i < 50; i++) {
                const result = ByCategory(cards, { ranks: null, now: NOW });
                seen.add(result[0].category);
            }
            assert.isTrue(seen.has('A') && seen.has('B'));
        });

    });

});
