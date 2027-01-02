import { Statistics } from '../../scripts/data/Statistics.js';

describe('Statistics.calculate', function () {

    it('should count total cards', function () {
        const cards = [{}, {}, {}];
        const stats = Statistics.calculate(cards);
        assert.equal(stats.total, 3);
    });

    it('should count unseen cards', function () {
        const cards = [
            { seen: 0 },
            { seen: 1 },
            { seen: 0 }
        ];
        const stats = Statistics.calculate(cards);
        assert.equal(stats.unseen, 2);
    });

    it('should count today cards correctly', function () {
        const cards = [
            { seen: 1, lastSeen: new Date(2026, 6, 1) },
            { seen: 2, lastSeen: new Date(2026, 6, 1) },
            { seen: 1, lastSeen: new Date(2026, 6, 2) },
            { seen: 0, lastSeen: new Date(2026, 6, 1) } // Unseen card, should not count as today
        ];
        const stats = Statistics.calculate(cards, new Date(2026, 6, 1));
        assert.equal(stats.today, 2);
    });

    it('should compute rank distribution', function () {
        const cards = [
            { rank: 'Core' },
            { rank: 'Hard' },
            { rank: 'Hard' }
        ];
        const stats = Statistics.calculate(cards);
        assert.deepEqual(stats.ranks, { Core: 1, Hard: 2 });
    });

    it('should compute category distribution', function () {
        const cards = [
            { category: 'a' },
            { category: 'b' },
            { category: 'a' }
        ];
        const stats = Statistics.calculate(cards);
        assert.deepEqual(stats.categories, { a: 2, b: 1 });
    });

    it('should exclude cards with a future added date', function () {
        const now = new Date(2026, 6, 1);
        const nowMs = now.getTime();
        const cards = [
            { added: nowMs - 1000 }, // past — included
            { added: nowMs },         // exactly now — included
            { added: nowMs + 1000 }  // future — excluded
        ];
        const stats = Statistics.calculate(cards, now);
        assert.equal(stats.current, 2);
    });

    it('should handle empty input', function () {
        const stats = Statistics.calculate([]);
        assert.equal(stats.total, 0);
        assert.equal(stats.today, 0);
        assert.equal(stats.unseen, 0);
        assert.deepEqual(stats.ranks, {});
        assert.deepEqual(stats.categories, {});
    });

    it('should not count a card as today if lastSeen is null', function () {
        const cards = [{ seen: 1, lastSeen: null }];
        const stats = Statistics.calculate(cards, new Date(2026, 6, 1));
        assert.equal(stats.today, 0);
    });

    it('should include all rank values in the rank distribution', function () {
        const cards = [
            { rank: 'Easy' },
            { rank: 'Easy' },
            { rank: 'Core' }
        ];
        const stats = Statistics.calculate(cards);
        assert.deepEqual(stats.ranks, { Easy: 2, Core: 1 });
    });
});

describe('Statistics.render', function () {

    it('should render basic stats', function () {
        const stats = {
            total: 12,
            current: 10,
            unseen: 3,
            today: 5,
            ranks: {},
            categories: {}
        };
        const html = Statistics.render(stats);
        assert.include(html, 'Total Cards:</strong> 12');
        assert.include(html, 'Current Cards:</strong> 10');
        assert.include(html, 'Never Seen:</strong> 3');
        assert.include(html, 'Today:</strong> 5');
    });

    it('should render ranks in Hard, Core, Easy, Cold order', function () {
        const stats = {
            total: 0,
            unseen: 0,
            today: 0,
            ranks: { Hard: 1, Core: 1, Easy: 1, Cold: 1 },
            categories: {}
        };
        const html = Statistics.render(stats);
        const order = [
            html.indexOf('Hard'),
            html.indexOf('Core'),
            html.indexOf('Easy'),
            html.indexOf('Cold')
        ];
        assert.isTrue(order[0] < order[1] && order[1] < order[2] && order[2] < order[3]);
    });

    it('should render categories alphabetically', function () {
        const stats = {
            total: 0,
            unseen: 0,
            today: 0,
            ranks: {},
            categories: { banana: 1, apple: 1 }
        };
        const html = Statistics.render(stats);
        const order = [
            html.indexOf('apple'),
            html.indexOf('banana')
        ];
        assert.isTrue(order[0] < order[1]);
    });

    it('should render rank counts correctly', function () {
        const stats = { total: 3, unseen: 0, today: 0, ranks: { Core: 2, Hard: 1 }, categories: {} };
        const html = Statistics.render(stats);
        assert.include(html, 'Core:</strong> 2');
        assert.include(html, 'Hard:</strong> 1');
    });

    it('should render category counts correctly', function () {
        const stats = { total: 3, unseen: 0, today: 0, ranks: {}, categories: { greetings: 3 } };
        const html = Statistics.render(stats);
        assert.include(html, 'greetings:</strong> 3');
    });

    it('should render Easy rank correctly', function () {
        const stats = { total: 2, unseen: 0, today: 0, ranks: { Easy: 2 }, categories: {} };
        const html = Statistics.render(stats);
        assert.include(html, 'Easy:</strong> 2');
    });

});
