//=============================================================================
// ApplicationScreenSettings.js
//
// Settings screen: sound toggles and cache version. Opened from the hamburger
// menu; the hamburger click listener is registered here.
//=============================================================================

export class ApplicationScreenSettings {

    #gameplay = null;

    constructor(gameplay) {
        this.#gameplay = gameplay;
        document.getElementById("hamburger").addEventListener("click", (e) => {
            e.stopPropagation();
            this.show();
        });
    }

    async show() {
        document.getElementById("gameMenu").classList.add("hidden");
        document.getElementById("configurationMenu").classList.add("hidden");
        document.getElementById("studyArea").classList.add("hidden");
        document.getElementById("settingsArea").classList.remove("hidden");

        if ('caches' in window) {
            const keys = await caches.keys();
            const key = keys.find(k => k.startsWith('dotlingo-')) || '—';
            const el = document.getElementById("settingsCacheVersion");
            if (el) el.textContent = key;
        }

        this.#refresh();
    }

    toggleSound(type) {
        if (Object.prototype.hasOwnProperty.call(this.#gameplay.sound, type)) {
            this.#gameplay.sound[type] = !this.#gameplay.sound[type];
        }
        this.#refresh();
    }

    #refresh() {
        const sound = this.#gameplay.sound;
        const foreignEl = document.getElementById("settingsForeignSound");
        if (foreignEl) foreignEl.innerHTML = sound.foreign ? "&#128266; Foreign Sound" : "&#128263; Foreign Sound";
        const nativeEl = document.getElementById("settingsNativeSound");
        if (nativeEl) nativeEl.innerHTML = sound.native ? "&#128266; Native Sound" : "&#128263; Native Sound";
    }

}
