//=============================================================================
// DatasetTests.js
//
//=============================================================================
import { Dataset } from '../../scripts/data/Dataset.js';
import { Card } from '../../scripts/game/Card.js';
import { Comment } from '../../scripts/data/Comment.js';
import { parseDate } from '../../scripts/data/Utilities.js';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readDataFile = (name) => readFileSync(resolve(__dirname, '../../data', name), 'utf8');

describe('Dataset', function () {

    describe('parse()', function () {

        it('should parse a hash line as a Comment', function () {
            const items = Dataset.parse('# Section header');
            assert.equal(items.length, 1);
            assert.equal(items[0].type, 'Comment');
            assert.equal(items[0].value, '# Section header');
        });

        it('should parse an empty line as a Comment with empty value', function () {
            const items = Dataset.parse('');
            assert.equal(items.length, 1);
            assert.equal(items[0].type, 'Comment');
            assert.equal(items[0].value, '');
        });

        it('should parse a pipe-separated line as a Card with correct fields', function () {
            const items = Dataset.parse('hola | hello | 👋 | greetings | false | 2026-01-01 | 2026-04-01 | 5 | 1.5000 | Hard | a note');
            assert.equal(items.length, 1);
            const card = items[0];
            assert.equal(card.front, 'hola');
            assert.equal(card.back, 'hello');
            assert.equal(card.emoji, '👋');
            assert.equal(card.category, 'greetings');
            assert.equal(card.favourite, false);
            assert.equal(card.seen, 5);
            assert.approximately(card.grade, 1.5, 0.0001);
            assert.equal(card.rank, 'Hard');
            assert.equal(card.comment, 'a note');
        });

        it('should set grade to null when the grade field is empty', function () {
            const items = Dataset.parse('hola | hello |  | greetings | false | 2026-01-01 |  | 0 |  | Core |');
            assert.isNull(items[0].grade);
        });

        it('should exclude a card with an empty front', function () {
            const items = Dataset.parse(' | hello |  | greetings | false | 2026-01-01 |  | 0 |  | Core |');
            assert.equal(items.length, 0);
        });

        it('should exclude a card with an empty back', function () {
            const items = Dataset.parse('hola |  |  | greetings | false | 2026-01-01 |  | 0 |  | Core |');
            assert.equal(items.length, 0);
        });

        it('should parse mixed lines preserving order', function () {
            const text = '# header\nhola | hello |  | test | false | 2026-01-01 |  | 0 |  | Core |\n# footer';
            const items = Dataset.parse(text);
            assert.equal(items.length, 3);
            assert.equal(items[0].type, 'Comment');
            assert.equal(items[1].front, 'hola');
            assert.equal(items[2].type, 'Comment');
        });

    });

    describe('serialize()', function () {

        it('should serialize a Comment to its value string', function () {
            const text = Dataset.serialize([new Comment('# Section header')]);
            assert.equal(text, '# Section header');
        });

        it('should serialize a Card with fields in the correct order', function () {
            const card = new Card({
                front: 'hola', back: 'hello', emoji: '👋', category: 'greetings',
                added: parseDate('2026-01-01'), lastSeen: parseDate('2026-04-01'),
                seen: 3, grade: 1.5, rank: 'Core', comment: 'a note'
            });
            const parts = Dataset.serialize([card]).split(' | ');
            assert.equal(parts[0], 'hola');        // front
            assert.equal(parts[1], 'hello');       // back
            assert.equal(parts[2], '👋');          // emoji
            assert.equal(parts[3], 'greetings');   // category
            assert.equal(parts[4], 'false');       // favourite
            // parts[5] = added, parts[6] = lastSeen (date formatting is timezone-sensitive)
            assert.equal(parts[7], '3');           // seen
            assert.equal(parts[8], '1.5000');      // grade
            assert.equal(parts[9], 'Core');        // rank
            assert.equal(parts[10], 'a note');     // comment
        });

        it('should serialize a null grade as an empty field', function () {
            const card = new Card({ front: 'hola', back: 'hello' });
            const parts = Dataset.serialize([card]).split(' | ');
            assert.equal(parts[8], ''); // grade is at index 8
        });

        it('should join multiple items with newlines', function () {
            const items = [new Comment('# header'), new Card({ front: 'hola', back: 'hello' })];
            const lines = Dataset.serialize(items).split('\n');
            assert.equal(lines.length, 2);
        });

    });

    describe('validate()', function () {

        const VALID = 'hola | hello |  | greetings | false | 2026-01-01 |  | 0 |  | Core |';

        it('returns null for a valid line', function () {
            assert.isNull(Dataset.validate(VALID));
        });

        it('returns null for comment lines and blank lines', function () {
            assert.isNull(Dataset.validate('# comment\n\n# another'));
        });

        it('returns null for mixed valid and comment lines', function () {
            assert.isNull(Dataset.validate(`# header\n${VALID}`));
        });

        it('reports error for wrong column count', function () {
            const err = Dataset.validate('hola | hello | only | three');
            assert.isNotNull(err);
            assert.include(err.message, 'columns');
        });

        it('reports correct lineNum for the bad line', function () {
            const err = Dataset.validate(`${VALID}\nhola | hello | only | three`);
            assert.equal(err.lineNum, 2);
        });

        it('reports error for empty front', function () {
            const err = Dataset.validate(' | hello |  | greetings | false | 2026-01-01 |  | 0 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Front');
        });

        it('reports error for empty back', function () {
            const err = Dataset.validate('hola |  |  | greetings | false | 2026-01-01 |  | 0 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Back');
        });

        it('reports error for invalid favourite value', function () {
            const err = Dataset.validate('hola | hello |  | greetings | yes | 2026-01-01 |  | 0 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Favourite');
        });

        it('accepts "true" and "false" as favourite values', function () {
            assert.isNull(Dataset.validate('hola | hello |  | greetings | true | 2026-01-01 |  | 0 |  | Core |'));
            assert.isNull(Dataset.validate(VALID));
        });

        it('reports error for invalid added date', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | not-a-date |  | 0 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Added');
        });

        it('reports error for invalid last seen date', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | 2026-01-01 | bad-date | 0 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Last seen');
        });

        it('reports error for negative seen count', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | 2026-01-01 |  | -1 |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Seen');
        });

        it('reports error for non-numeric seen count', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | 2026-01-01 |  | abc |  | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Seen');
        });

        it('reports error for non-numeric grade', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | 2026-01-01 |  | 0 |abc | Core |');
            assert.isNotNull(err);
            assert.include(err.message, 'Grade');
        });

        it('accepts empty grade', function () {
            assert.isNull(Dataset.validate(VALID));
        });

        it('reports error for invalid rank', function () {
            const err = Dataset.validate('hola | hello |  | greetings | false | 2026-01-01 |  | 0 |  | 5 | ');
            assert.isNotNull(err);
            assert.include(err.message, 'Rank');
        });

        it('accepts rank name values Hard, Core, Easy, Cold', function () {
            const base = (level) => `hola | hello |  | greetings | false | 2026-01-01 |  | 0 |  | ${level} | `;
            assert.isNull(Dataset.validate(base('Hard')));
            assert.isNull(Dataset.validate(base('Core')));
            assert.isNull(Dataset.validate(base('Easy')));
            assert.isNull(Dataset.validate(base('Cold')));
        });

    });

    describe('round-trip', function () {

        it('should preserve Card fields through serialize then parse', function () {
            const original = new Card({
                front: 'hola', back: 'hello', emoji: '👋', category: 'greetings',
                added: parseDate('2026-01-01'), lastSeen: parseDate('2026-04-01'),
                seen: 5, grade: 1.75, rank: 'Hard', comment: 'a note'
            });
            const parsed = Dataset.parse(Dataset.serialize([original]))[0];
            assert.equal(parsed.front, original.front);
            assert.equal(parsed.back, original.back);
            assert.equal(parsed.emoji, original.emoji);
            assert.equal(parsed.category, original.category);
            assert.equal(parsed.seen, original.seen);
            assert.approximately(parsed.grade, original.grade, 0.0001);
            assert.equal(parsed.rank, original.rank);
            assert.equal(parsed.comment, original.comment);
        });

        it('should preserve a Comment through serialize then parse', function () {
            const original = new Comment('# Section header');
            const parsed = Dataset.parse(Dataset.serialize([original]))[0];
            assert.equal(parsed.type, 'Comment');
            assert.equal(parsed.value, original.value);
        });

    });

    describe('data files', function () {

        const files = [
            'Blair-Spanish-Verbs.txt',
            'Blair-Spanish-Vocabulary.txt',
            'Blair-Spanish-Topics.txt',
            'Blair-French-Verbs.txt',
            'Blair-French-Vocabulary.txt',
            'Blair-French-Topics.txt',
        ];

        files.forEach(name => {
            it(`${name} should have no formatting errors`, function () {
                const result = Dataset.validate(readDataFile(name));
                assert.isNull(result, result ? `Line ${result.lineNum}: ${result.message} — "${result.data}"` : '');
            });
        });

        files.forEach(name => {
            it(`${name} should have no duplicate cards`, function () {
                const lines = readDataFile(name).split('\n');
                const seen = new Map();
                const duplicates = [];
                lines.forEach((line, idx) => {
                    const trimmed = line.trim();
                    if (!trimmed || trimmed.startsWith('#')) return;
                    const parts = trimmed.split('|');
                    if (parts.length < 2) return;
                    const front = parts[0].trim();
                    const back = parts[1].trim();
                    if (!front || !back) return;
                    const key = `${front}\x00${back}`;
                    const lineNum = idx + 1;
                    if (seen.has(key)) {
                        duplicates.push(`Line ${lineNum} is a duplicate of line ${seen.get(key)}: "${front}"`);
                    } else {
                        seen.set(key, lineNum);
                    }
                });
                assert.equal(duplicates.length, 0, '\n' + duplicates.join('\n'));
            });
        });

        files.forEach(name => {
            it(`${name}: Easy cards must have grade 0`, function () {
                const cards = Dataset.parse(readDataFile(name)).filter(item => item.type !== 'Comment');
                const bad = cards.filter(c => c.rank === 'Easy' && c.grade !== null && c.grade !== 0);
                assert.equal(bad.length, 0,
                    bad.map(c => `"${c.front}": grade=${c.grade}`).join('\n'));
            });
        });

        files.forEach(name => {
            it(`${name}: Core and Hard cards with a grade must be in range [1.0, 3.0]`, function () {
                const cards = Dataset.parse(readDataFile(name)).filter(item => item.type !== 'Comment');
                const bad = cards.filter(c =>
                    (c.rank === 'Core' || c.rank === 'Hard') &&
                    c.grade !== null &&
                    (c.grade < 1.0 || c.grade > 3.0)
                );
                assert.equal(bad.length, 0,
                    bad.map(c => `"${c.front}" (${c.rank}): grade=${c.grade}`).join('\n'));
            });
        });

    });

});
