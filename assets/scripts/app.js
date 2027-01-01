import { Gameplay } from "./Gameplay.js"
import { ApplicationScreenStudy } from "./ApplicationScreenStudy.js"
import { ApplicationScreenStatistics } from "./ApplicationScreenStatistics.js"
import { ApplicationScreenDatasetEdit } from "./ApplicationScreenDatasetEdit.js"
import { ApplicationScreenCardEdit } from "./ApplicationScreenCardEdit.js"
import { ApplicationDropdownMenu } from "./ApplicationDropdownMenu.js"
import { ApplicationScreenDailyLog } from "./ApplicationScreenDailyLog.js"

//=============================================================================
// Globals
//=============================================================================
export const gameplay = new Gameplay(console);
gameplay.direction = "recall";

dataMigrationGradeV2();

//=============================================================================
// Data Migration — remove this function once all devices have run it once.
//=============================================================================
function dataMigrationGradeV2() {
    if (typeof localStorage === 'undefined') return;
    if (localStorage.getItem('dotlingo-grade-v2')) return;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || key.startsWith('dotlingo-')) continue; // skip system keys; deck keys are name_language
        try {
            const data = JSON.parse(localStorage.getItem(key));
            if (!Array.isArray(data)) continue;
            let changed = false;
            for (const item of data) {
                if (item.type !== 'Card') continue;
                const g = item.grade ?? item.penalty;
                if (g != null) {
                    item.grade = Math.min(g + 1, 3.0);
                    delete item.penalty;
                    changed = true;
                }
            }
            if (changed) localStorage.setItem(key, JSON.stringify(data));
        } catch { /* not a valid deck — skip */ }
    }
    localStorage.setItem('dotlingo-grade-v2', '1');
}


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
    const dirEl = document.querySelector(`input[name="direction"][value="${gameplay.direction}"]`);
    if (dirEl) dirEl.checked = true;
    const timeoutEl = document.querySelector(`input[name="timeout"][value="${gameplay.timeout}"]`);
    if (timeoutEl) timeoutEl.checked = true;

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
            updateRankCounts();
        });

        container.appendChild(label);
    });

    updateRankCounts();
}

function updateRankCounts() {
    const c = gameplay.rankCounts();
    document.getElementById("rankNormal").textContent = `Normal (${c.normal})`;
    document.getElementById("rankNew").textContent    = `New (${c.new})`;
    document.getElementById("rankHard").textContent   = `Hard (${c.hard})`;
    document.getElementById("rankReview").textContent = `Review (${c.review})`;
    document.getElementById("rankAll").textContent    = `All (${c.all})`;
    document.getElementById("rankCold").textContent   = `Cold (${c.cold})`;
}

function backToMenu() {
    document.getElementById("gameMenu").classList.remove("hidden");
    document.getElementById("configurationMenu").classList.add("hidden");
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

window.selectGameRank = v => gameplay.rank = v
window.selectGameDirection = v => gameplay.direction = v
window.selectGameTimeout = v => gameplay.timeout = parseInt(v)
window.selectOnlyFavourites = v => { gameplay.onlyFavourites = v; updateRankCounts(); }

const screenStudy = new ApplicationScreenStudy(gameplay, { backToMenu });
window.startGame = (rank) => screenStudy.startGame(rank);
window.startRound = () => screenStudy.startRound();
window.cardClick = () => screenStudy.finishRound();
window.finishRound = () => screenStudy.finishRound();
window.cycleRound = (difficulty, rank) => screenStudy.cycleRound(difficulty, rank);
window.endGame = () => screenStudy.endGame();
window.toggleFavourite = (event) => screenStudy.toggleFavourite(event);
window.swipeEdit = () => screenCardEdit.show();
window.swipeCold = () => { gameplay.markCold(); screenStudy.startRound(); };

const dropdownMenu = new ApplicationDropdownMenu(gameplay);
window.toggleSound = (type) => dropdownMenu.toggleSound(type);

window.selectGame = selectGame;
window.configureGame = configureGame;
window.backToMenu = backToMenu;

const screenCardEdit = new ApplicationScreenCardEdit(gameplay, { startRound: () => screenStudy.startRound(), menu: document.getElementById("dropdownMenu") });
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

// Initial render of menu items
dropdownMenu.refresh();