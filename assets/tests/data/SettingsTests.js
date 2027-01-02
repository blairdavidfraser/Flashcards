//=============================================================================
// SettingsTests.js
//
// Tests for Settings.get() fallback logic. The key invariant: get() must
// always return a usable settings object even when localStorage is absent,
// corrupt, or was saved in an older format (e.g. empty decks array, empty
// username string). This bug class caused the game menu to render empty on
// first load when prior localStorage data was in an unexpected shape.
//=============================================================================

// Provide a minimal localStorage shim for the Node test environment.
function makeStorage(initial = {}) {
    const store = { ...initial };
    return {
        getItem:    (k) => store[k] ?? null,
        setItem:    (k, v) => { store[k] = v; },
        removeItem: (k) => { delete store[k]; },
    };
}

async function loadGet(storage) {
    globalThis.localStorage = storage;
    // Re-import fresh each time so module-level reads see the current storage.
    const mod = await import('../../scripts/data/Settings.js?t=' + Date.now());
    return mod.get;
}

describe('Settings', function () {

    describe('get()', function () {

        it('returns default username when localStorage is empty', async function () {
            const get = await loadGet(makeStorage());
            assert.isString(get().username);
            assert.isAbove(get().username.length, 0);
        });

        it('returns default decks when localStorage is empty', async function () {
            const get = await loadGet(makeStorage());
            assert.isArray(get().decks);
            assert.isAbove(get().decks.length, 0);
            assert.ok(get().decks[0].language, 'deck entry must have language');
            assert.ok(get().decks[0].deck,     'deck entry must have deck');
        });

        it('returns defaults when saved decks is an empty array', async function () {
            // This was the bug: [] ?? defaults returns [] because ?? only guards null/undefined.
            const saved = JSON.stringify({ username: 'Blair', decks: [], sound: { native: false, foreign: true }, timeout: 0 });
            const get = await loadGet(makeStorage({ 'dotlingo-settings': saved }));
            assert.isAbove(get().decks.length, 0, 'empty saved decks should fall back to defaults');
        });

        it('returns defaults when saved username is an empty string', async function () {
            const saved = JSON.stringify({ username: '', decks: [{ language: 'Spanish', deck: 'Vocabulary' }], sound: { native: false, foreign: true }, timeout: 0 });
            const get = await loadGet(makeStorage({ 'dotlingo-settings': saved }));
            assert.isAbove(get().username.length, 0, 'empty saved username should fall back to default');
        });

        it('returns saved values when settings are valid', async function () {
            const saved = JSON.stringify({
                username: 'TestUser',
                decks: [{ language: 'Spanish', deck: 'Vocabulary' }, { language: 'French', deck: 'Verbs' }],
                sound: { native: true, foreign: false },
                timeout: 4,
            });
            const get = await loadGet(makeStorage({ 'dotlingo-settings': saved }));
            const s = get();
            assert.equal(s.username, 'TestUser');
            assert.equal(s.decks.length, 2);
            assert.equal(s.decks[0].language, 'Spanish');
            assert.equal(s.timeout, 4);
            assert.equal(s.sound.native, true);
        });

        it('returns defaults when localStorage contains corrupt JSON', async function () {
            const get = await loadGet(makeStorage({ 'dotlingo-settings': 'not-json{{{' }));
            assert.isArray(get().decks);
            assert.isAbove(get().decks.length, 0);
        });

    });

});
