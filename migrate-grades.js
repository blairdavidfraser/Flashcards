#!/usr/bin/env node
// migrate-grades.js
// One-time script: adds 1 to each non-null grade/penalty value in data files,
// caps at 3.0, and updates header comments from penalty/level to grade/rank.
// Run with: node migrate-grades.js

import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, 'assets', 'data');

const files = readdirSync(DATA_DIR)
    .filter(f => /^Blair-(Spanish|French)-.*\.txt$/.test(f))
    .map(f => join(DATA_DIR, f));

for (const filePath of files) {
    const lines = readFileSync(filePath, 'utf8').split('\n');
    let gradesMigrated = 0;

    const updated = lines.map(line => {

        // Schema header line: rename penalty → grade, level → rank
        if (line.startsWith('# front |') && line.includes('penalty') && line.includes('level'))
            return line.replace(' penalty ', ' grade ').replace(' level ', ' rank ');

        // Penalty section header
        if (line.startsWith('# penalty ::'))
            return '# grade :: float (1.0–3.0)';

        // Penalty section body — remap each bullet to a grade description
        if (line.includes('score, that gets higher'))
            return '#   - Represents the historical difficulty of the card (exponential moving average of past ratings).';
        if (line.includes('Increases as the card is shown'))
            return '#   - 1.0 = well known; 3.0 = very hard.';
        if (line.includes('Increases faster if the card is ranked'))
            return '#   - An empty grade means the card has not been seen (seen=0).';
        if (line.includes('empty penalty means'))
            return '#   - When generating new cards, leave the grade column empty.';
        if (line.includes('leave the penalty column empty'))
            return null; // merged into the line above; drop this one

        // Level section header and generation note
        if (line.startsWith('# level ::'))
            return line.replace('# level ::', '# rank ::');
        if (line.includes('populate level as Hard'))
            return line.replace('populate level as Hard', 'populate rank as Hard');

        // Skip comment and blank lines for data value migration
        if (line.startsWith('#') || line.trim() === '') return line;

        // Data row: migrate grade value in column 8 (0-indexed)
        const parts = line.split(' | ');
        if (parts.length < 9) return line;
        const gradeStr = parts[8]?.trim();
        if (gradeStr) {
            const migrated = Math.min(parseFloat(gradeStr) + 1, 3.0);
            parts[8] = migrated.toFixed(4);
            gradesMigrated++;
        }
        return parts.join(' | ');

    }).filter(l => l !== null);

    writeFileSync(filePath, updated.join('\n'), 'utf8');
    console.log(`${filePath.split('/').pop()}: ${gradesMigrated} grade values migrated.`);
}

console.log('Done.');
