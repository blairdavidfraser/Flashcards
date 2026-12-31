//=============================================================================
// Statistics.js
//
// Calculates and renders aggregate statistics for a deck: card counts by rank,
// by category, seen today, etc.
//=============================================================================
import { formatDate } from './Utilities.js';

const RANK_ORDER = ['Hard', 'Core', 'Easy', 'Cold'];

export class Statistics {

    static calculate(cards, now = new Date()) {
        const nowMs = now.getTime();
        const today = formatDate(now);
        const current = cards.filter(c => !c.added || c.added <= nowMs);
        return {
            total: cards.length,
            current: current.length,
            today: current.filter(c => c.seen > 0 && c.lastSeen && formatDate(c.lastSeen) === today).length,
            unseen: current.filter(c => c.seen === 0).length,
            ranks: current.reduce((a, c) => (a[c.rank] = (a[c.rank] || 0) + 1, a), {}),
            categories: current.reduce((a, c) => (a[c.category] = (a[c.category] || 0) + 1, a), {})
        };
    }

    static render(stats) {
        let html = `
        <p><strong>Total Cards:</strong> ${stats.total}</p>
        <p><strong>Current Cards:</strong> ${stats.current}</p>
        <p><strong>Never Seen:</strong> ${stats.unseen}</p>
        <p><strong>Today:</strong> ${stats.today}</p>
        <hr/>`;

        RANK_ORDER.forEach(rank => {
            if (stats.ranks[rank] !== undefined) {
                html += `<p><strong>${rank}:</strong> ${stats.ranks[rank]}</p>`;
            }
        });

        html += '<hr/>';

        Object.keys(stats.categories)
            .sort()
            .forEach(cat => {
                html += `<p><strong>${cat}:</strong> ${stats.categories[cat]}</p>`;
            });

        return html;
    }

}
