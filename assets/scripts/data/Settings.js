//=============================================================================
// Settings.js
//
// Loads and saves application settings to localStorage. Provides code-level
// defaults from GlobalParameters when no saved settings exist.
//
// Settings shape:
//   { username, decks: [{language, deck}, ...], sound: {foreign, native}, timeout }
//
// Decks is a flat ordered list of (language, deck) tuples. Language rows on the
// game menu appear in first-occurrence order; decks within a language appear in
// list order.
//=============================================================================
import { USERNAME } from '../game/GlobalParameters.js'

const KEY = 'dotlingo-settings';

const DEFAULT_DECKS = [
    { language: "Spanish", deck: "Vocabulary" },
    { language: "Spanish", deck: "Verbs" },
    { language: "Spanish", deck: "Topics" },
    { language: "Spanish", deck: "Conversations" },
    { language: "French",  deck: "Vocabulary" },
    { language: "French",  deck: "Verbs" },
    { language: "French",  deck: "Topics" },
];

const DEFAULTS = {
    username: USERNAME,
    decks: DEFAULT_DECKS,
    sound: { foreign: true, native: false },
    timeout: 0,
};

export function get() {
    try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
            const saved = JSON.parse(raw);
            const decks = Array.isArray(saved.decks) && saved.decks.length > 0
                ? saved.decks
                : DEFAULTS.decks;
            return {
                username: saved.username || DEFAULTS.username,
                decks,
                sound:    saved.sound    ?? DEFAULTS.sound,
                timeout:  saved.timeout  ?? DEFAULTS.timeout,
            };
        }
    } catch { /* corrupt settings — fall through */ }
    return { ...DEFAULTS, decks: [...DEFAULTS.decks], sound: { ...DEFAULTS.sound } };
}

export function save(settings) {
    localStorage.setItem(KEY, JSON.stringify(settings));
}
