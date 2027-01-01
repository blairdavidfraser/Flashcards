import { Gameplay } from "./Gameplay.js"
import { ApplicationScreenStudy } from "./ApplicationScreenStudy.js"
import { ApplicationScreenStatistics } from "./ApplicationScreenStatistics.js"
import { ApplicationScreenDatasetEdit } from "./ApplicationScreenDatasetEdit.js"
import { ApplicationScreenCardEdit } from "./ApplicationScreenCardEdit.js"
import { ApplicationScreenSettings } from "./ApplicationScreenSettings.js"
import { ApplicationScreenDailyLog } from "./ApplicationScreenDailyLog.js"
import { get as getSettings } from "./Settings.js"

//=============================================================================
// Globals
//=============================================================================
export const gameplay = new Gameplay(console);
gameplay.direction = "recall";

const _startupSettings = getSettings();
gameplay.sound   = _startupSettings.sound;
gameplay.timeout = _startupSettings.timeout;

//=============================================================================
// Game Menu
//=============================================================================

function buildGameMenu() {
    const settings = getSettings();
    const container = document.getElementById("gameMenu");

    container.querySelectorAll(".language-block:not(#dailyLogBlock)").forEach(el => el.remove());

    const languages = [];
    const decksByLang = {};
    for (const { language, deck } of settings.decks) {
        if (!decksByLang[language]) { languages.push(language); decksByLang[language] = []; }
        decksByLang[language].push(deck);
    }

    const logBlock = document.getElementById("dailyLogBlock");
    for (const lang of languages) {
        const selectId = `deckSelect_${lang.replace(/\W+/g, '_')}`;
        const options = decksByLang[lang].map(d => `<option value="${d}">${d}</option>`).join('');
        const block = document.createElement("div");
        block.className = "language-block";
        block.innerHTML = `
            <div class="game-row">
                <span class="game-name">${lang}</span>
                <select id="${selectId}">${options}</select>
                <div class="game-actions">
                    <a href="#" onclick="selectGame(document.getElementById('${selectId}').value,'${lang}'); return false;">Learn</a> ::
                    <a href="#" onclick="editGameDataset(document.getElementById('${selectId}').value,'${lang}'); return false;">Edit</a> ::
                    <a href="#" onclick="statistics(document.getElementById('${selectId}').value,'${lang}'); return false;">Statistics</a>
                </div>
            </div>`;
        container.insertBefore(block, logBlock);
    }
}

buildGameMenu();

//=============================================================================
// Menu and Game Configuration
//=============================================================================

function selectGame(name, language) {
    gameplay.name = name;
    gameplay.language = language;
    gameplay.conversationMode = (name === 'Conversations');

    document.getElementById("gameMenu").classList.add("hidden")
    document.getElementById("configurationMenu").classList.remove("hidden");
    document.getElementById("languageTitle").innerText = gameplay.language

    configureGame()
}

function configureGame() {
    const { counts, categories } = gameplay.load();
    const container = document.getElementById("categoryFilters");
    container.innerHTML = "";
    categories.forEach(cat => {
        const id = "cat_" + cat.replace(/\s+/g, "_");
        const label = document.createElement("label");
        label.innerHTML = `<p><input type="checkbox" id="${id}" checked>${cat} (${counts[cat]})</p>`;

        const checkbox = label.querySelector("input");
        checkbox.addEventListener("change", () => {
            if (checkbox.checked) gameplay.categories.add(cat);
            else gameplay.categories.delete(cat);
            updatePresetCounts();
        });

        container.appendChild(label);
    });

    updatePresetCounts();
}

function updatePresetCounts() {
    const c = gameplay.presetCounts();
    document.getElementById("presetRecallCore").textContent        = `RecallCore (${c.recallCore})`;
    document.getElementById("presetRecallReview").textContent      = `RecallReview (${c.easyCards})`;
    document.getElementById("presetRecognitionReview").textContent = `RecognitionReview (${c.easyCards})`;
    const seqEl = document.getElementById("presetRecallSequential");
    if (seqEl) {
        seqEl.textContent = `RecallSequential (${c.recallSequential})`;
        seqEl.classList.toggle("hidden", !gameplay.conversationMode);
    }
}

function backToMenu() {
    document.getElementById("gameMenu").classList.remove("hidden");
    document.getElementById("configurationMenu").classList.add("hidden");
    document.getElementById("settingsArea").classList.add("hidden");
    const logContent = document.getElementById("dailyLogContent");
    const logToggle = document.getElementById("dailyLogToggle");
    if (logContent) logContent.classList.add("hidden");
    if (logToggle) logToggle.textContent = "▸";
    document.getElementById("studyArea").classList.add("hidden")

    let edit = document.getElementById("editArea")
    if (edit) edit.classList.add("hidden")
    const editBox = document.getElementById("editBox");
    if (editBox) editBox.value = "";
    let reset = document.getElementById("resetArea")
    if (reset) reset.classList.add("hidden")
    document.getElementById("statsArea").classList.add("hidden")
    document.getElementById("editCardArea").classList.add("hidden")
}







//=============================================================================
// Utility functions 
//=============================================================================

window.selectOnlyFavourites = v => { gameplay.onlyFavourites = v; updatePresetCounts(); }

const screenStudy = new ApplicationScreenStudy(gameplay, { backToMenu });
window.startPreset = (preset) => screenStudy.startGame(preset);
window.startRound = () => screenStudy.startRound();
window.cardClick = () => screenStudy.finishRound();
window.finishRound = () => screenStudy.finishRound();
window.cycleRound = (difficulty, rank) => screenStudy.cycleRound(difficulty, rank);
window.endGame = () => screenStudy.endGame();
window.toggleFavourite = (event) => screenStudy.toggleFavourite(event);
window.swipeEdit = () => screenCardEdit.show();
window.swipeCold = () => { gameplay.markCold(); screenStudy.startRound(); };

const screenSettings = new ApplicationScreenSettings(gameplay, { onSave: buildGameMenu, backToMenu });
window.settingsSave       = ()    => screenSettings.save();
window.settingsAddDeck    = ()    => screenSettings.addDeck();
window.settingsRemoveDeck = (i)   => screenSettings.removeDeck(i);

window.selectGame = selectGame;
window.configureGame = configureGame;
window.backToMenu = backToMenu;

const screenCardEdit = new ApplicationScreenCardEdit(gameplay, { startRound: () => screenStudy.startRound() });
window.showCardEdit = () => screenCardEdit.show();
window.saveCardEdit = () => screenCardEdit.save();
window.cancelEdit = () => screenCardEdit.cancel();
window.deleteCardEdit = () => screenCardEdit.delete();

const screenStatistics = new ApplicationScreenStatistics(console);
window.statistics = (name, language) => screenStatistics.show(name, language);

const screenDatasetEdit = new ApplicationScreenDatasetEdit(console, { backToMenu });
window.editGameDataset = (name, language) => screenDatasetEdit.show(name, language);
window.saveGameDataset = () => screenDatasetEdit.save();
window.selectAllText = () => screenDatasetEdit.selectAll();
window.searchDataset = (dir) => screenDatasetEdit.search(dir);
window.saveToGitHub = () => screenDatasetEdit.saveToGitHub();
window.saveGithubConfig = () => screenDatasetEdit.saveGithubConfig();
window.cancelGithubConfig = () => screenDatasetEdit.cancelGithubConfig();

const screenDailyLog = new ApplicationScreenDailyLog();
window.toggleDailyLog = () => {
    const content = document.getElementById("dailyLogContent");
    const toggle = document.getElementById("dailyLogToggle");
    const isHidden = content.classList.toggle("hidden");
    toggle.textContent = isHidden ? "▸" : "▾";
    if (!isHidden) screenDailyLog.show();
};

