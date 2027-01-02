//=============================================================================
// ApplicationScreenSettings.js
//
// Settings screen: username, deck list, timer, and sound configuration.
// Opened from the hamburger menu. Changes take effect only on Save.
//=============================================================================
import { get as getSettings, save as saveSettings } from '../data/Settings.js'

export class ApplicationScreenSettings {

    #gameplay = null;
    #onSave = null;
    #backToMenu = null;
    #editableDecks = [];

    constructor(gameplay, { onSave, backToMenu } = {}) {
        this.#gameplay = gameplay;
        this.#onSave = onSave;
        this.#backToMenu = backToMenu;

        document.getElementById("hamburger").addEventListener("click", (e) => {
            e.stopPropagation();
            const settingsArea = document.getElementById("settingsArea");
            if (!settingsArea.classList.contains("hidden")) {
                this.#backToMenu();
            } else {
                this.show();
            }
        });
    }

    async show() {
        document.getElementById("gameMenu").classList.add("hidden");
        document.getElementById("configurationMenu").classList.add("hidden");
        document.getElementById("studyArea").classList.add("hidden");
        document.getElementById("settingsArea").classList.remove("hidden");

        const settings = getSettings();
        this.#editableDecks = settings.decks.map(d => ({ ...d }));

        document.getElementById("settingsUsername").value = settings.username;

        const timeoutEl = document.querySelector(`input[name="settingsTimeout"][value="${settings.timeout}"]`);
        if (timeoutEl) timeoutEl.checked = true;

        document.getElementById("settingsNativeSound").checked  = settings.sound.native;
        document.getElementById("settingsForeignSound").checked = settings.sound.foreign;

        this.#renderDeckList();

        if ('caches' in window) {
            const keys = await caches.keys();
            const key = keys.find(k => k.startsWith('dotlingo-')) || '—';
            const el = document.getElementById("settingsCacheVersion");
            if (el) el.textContent = key;
        }
    }

    addDeck() {
        const lang = document.getElementById("settingsAddLang").value.trim();
        const deck = document.getElementById("settingsAddDeck").value.trim();
        if (!lang || !deck) return;
        this.#editableDecks.push({ language: lang, deck });
        document.getElementById("settingsAddLang").value = '';
        document.getElementById("settingsAddDeck").value = '';
        this.#renderDeckList();
    }

    removeDeck(index) {
        this.#editableDecks.splice(index, 1);
        this.#renderDeckList();
    }

    save() {
        const username = document.getElementById("settingsUsername").value.trim() || getSettings().username;
        const timeoutEl = document.querySelector('input[name="settingsTimeout"]:checked');
        const timeout = timeoutEl ? parseInt(timeoutEl.value) : 0;
        const sound = {
            native:  document.getElementById("settingsNativeSound").checked,
            foreign: document.getElementById("settingsForeignSound").checked,
        };
        const settings = { username, decks: this.#editableDecks, timeout, sound };
        saveSettings(settings);
        this.#gameplay.timeout = timeout;
        this.#gameplay.sound = sound;
        this.#onSave?.();
        this.#backToMenu?.();
    }

    #renderDeckList() {
        const container = document.getElementById("settingsDeckList");
        container.innerHTML = '';
        this.#editableDecks.forEach(({ language, deck }, i) => {
            const row = document.createElement("div");
            row.className = "settings-deck-entry";
            row.innerHTML = `${language} :: ${deck} <button onclick="settingsRemoveDeck(${i})">×</button>`;
            container.appendChild(row);
        });
    }

}
