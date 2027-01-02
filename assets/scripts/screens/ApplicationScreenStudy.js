//=============================================================================
// ApplicationScreenStudy.js
//
// Controls the study screen: draws cards, handles flipping, manages difficulty
// buttons, timeout auto-advance, and touch swipe gestures.
//=============================================================================
import { DailyLog } from '../data/DailyLog.js';
import { CardRank } from '../game/CardRank.js';
import { cardSummary } from '../game/CardScoring.js';

export class ApplicationScreenStudy {

    #backToMenu = null;
    #timer = null;
    #swipeHandled = false;

    constructor(gameplay, { backToMenu } = {}) {
        this.gameplay = gameplay;
        this.#backToMenu = backToMenu;
    }

    startGame(preset) {
        this.gameplay.setPreset(preset);
        document.getElementById("configurationMenu").classList.add("hidden");
        document.getElementById("studyArea").classList.remove("hidden");
        this.#initSwipe();
        this.startRound();
    }

    startRound() {
        clearTimeout(this.#timer);
        this.gameplay.draw();
        window.speechSynthesis.cancel();
        this.#speakText(this.gameplay.state.questionSpeech, this.gameplay.state.questionLanguage);
        this.#updateStar();
        this.#updateTodayCount();
        this.#resetSwipe();
        document.getElementById("cardCategory").innerText = this.gameplay.state.card.category || "";
        document.getElementById("cardTop").innerHTML = this.#renderCardContent(this.gameplay.state.questionText);
        document.getElementById("cardEmoji").innerHTML = this.gameplay.state.questionEmoji;
        document.getElementById("cardBottom").innerHTML = "&nbsp;";
        document.getElementById("difficultyButtons").classList.add("hidden");
        document.getElementById("nextButtons").classList.add("hidden");
        document.getElementById("exitButton").classList.remove("hidden");
        document.getElementById("cardComment").innerHTML = "&nbsp;";
        document.getElementById("cardInfo").innerText = this.gameplay.state.card ? cardSummary(this.gameplay.state.card) : '';
        if (this.gameplay.timeout > 0) {
            this.#timer = setTimeout(() => this.finishRound(), this.gameplay.timeout * 1000);
        }
    }

    finishRound() {
        // Tap while card is swiped → snap back instead of flipping.
        if (this.#swipeHandled) {
            this.#swipeHandled = false;
            this.#resetSwipe();
            return;
        }
        clearTimeout(this.#timer);
        this.gameplay.reveal();
        this.#updateTodayCount();
        this.#speakText(this.gameplay.state.answerSpeech, this.gameplay.state.answerLanguage);
        document.getElementById("cardBottom").innerHTML = this.#renderCardContent(this.gameplay.state.answerText);
        document.getElementById("cardEmoji").innerHTML = this.gameplay.state.answerEmoji;
        if (this.gameplay.state.direction === "recognition") {
            document.getElementById("difficultyButtons").classList.add("hidden");
            document.getElementById("nextButtons").classList.remove("hidden");
        } else {
            document.getElementById("difficultyButtons").classList.remove("hidden");
            document.getElementById("nextButtons").classList.add("hidden");
            this.#highlightRankButton();
        }
        document.getElementById("exitButton").classList.add("hidden");
        document.getElementById("cardComment").innerText = this.gameplay.state.card ? this.gameplay.state.card.comment : '';
        document.getElementById("cardInfo").innerText = this.gameplay.state.card ? cardSummary(this.gameplay.state.card) : '';
        if (this.gameplay.timeout > 0) {
            this.#timer = setTimeout(() => this.cycleRound(), this.gameplay.timeout * 1000);
        }
    }

    cycleRound(difficulty = null, rank = null) {
        if (difficulty !== null) {
            this.gameplay.grade(difficulty, rank ?? this.gameplay.state.card.rank);
        }
        this.startRound();
    }

    endGame() {
        clearTimeout(this.#timer);
        this.gameplay.end();
        this.#backToMenu();
    }

    #updateTodayCount() {
        const { recognition, recall } = DailyLog.todayCounts(this.gameplay.name, this.gameplay.language);
        document.getElementById("cardTodayCount").innerText = `${recognition}/${recall}`;
    }

    #highlightRankButton() {
        const card = this.gameplay.state.card;
        const ids = ['btnEasy', 'btnDiff1', 'btnDiff2', 'btnDiff3', 'btnHard'];
        ids.forEach(id => document.getElementById(id)?.classList.remove('btn-rank-hint'));
        if (!card) return;
        if (card.rank === CardRank.Easy) {
            document.getElementById('btnEasy')?.classList.add('btn-rank-hint');
        } else if (card.rank === CardRank.Hard || card.grade === null) {
            document.getElementById('btnHard')?.classList.add('btn-rank-hint');
        } else {
            ['btnDiff1', 'btnDiff2', 'btnDiff3'].forEach(id => document.getElementById(id)?.classList.add('btn-rank-hint'));
        }
    }

    #updateStar() {
        const card = this.gameplay.state.card;
        const el = document.getElementById("cardHeaderLeft");
        if (el) el.innerHTML = card?.favourite ? "⭐" : "☆";
    }

    toggleFavourite(event) {
        event?.stopPropagation();
        const card = this.gameplay.state.card;
        if (!card) return;
        card.favourite = !card.favourite;
        this.gameplay.save();
        this.#updateStar();
    }

    #initSwipe() {
        const card = document.getElementById('card');
        if (card._swipeInit) return;
        card._swipeInit = true;

        const THRESHOLD = 60;   // px to trigger snap
        const SNAP = 110;       // px to snap to (matches panel width)

        let startX = 0, startY = 0, startOffset = 0;
        let isHorizontal = null;

        const snapTo = (x) => {
            card.style.transition = 'transform 0.2s ease';
            card.style.transform = `translateX(${x}px)`;
            this.#swipeHandled = (x !== 0);
        };

        card.addEventListener('touchstart', e => {
            const m = card.style.transform.match(/translateX\((-?[\d.]+)px\)/);
            startOffset = m ? parseFloat(m[1]) : 0;
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
            isHorizontal = null;
            card.style.transition = 'none';
        }, { passive: true });

        card.addEventListener('touchmove', e => {
            const dx = e.touches[0].clientX - startX;
            const dy = e.touches[0].clientY - startY;
            if (isHorizontal === null && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
                isHorizontal = Math.abs(dx) > Math.abs(dy);
            }
            if (!isHorizontal) return;
            e.preventDefault();
            card.style.transform = `translateX(${Math.max(-SNAP, Math.min(SNAP, startOffset + dx))}px)`;
        }, { passive: false });

        card.addEventListener('touchend', e => {
            if (!isHorizontal) return;
            const dx = e.changedTouches[0].clientX - startX;
            const total = startOffset + dx;
            snapTo(Math.abs(total) >= THRESHOLD ? (total > 0 ? SNAP : -SNAP) : 0);
        }, { passive: true });
    }

    #resetSwipe() {
        const card = document.getElementById('card');
        if (!card) return;
        card.style.transition = 'transform 0.2s ease';
        card.style.transform = 'translateX(0)';
        this.#swipeHandled = false;
    }

    #speakText(text, lang) {
        if (!text) return;
        const utterance = new SpeechSynthesisUtterance(text);
        const bcp47 = { Spanish: 'es', French: 'fr', English: 'en' }[lang];
        if (bcp47) {
            const voices = window.speechSynthesis.getVoices().filter(v => v.lang.startsWith(bcp47));
            if (voices.length) utterance.voice = voices[Math.floor(Math.random() * voices.length)];
            else utterance.lang = { Spanish: 'es-ES', French: 'fr-FR', English: 'en-CA' }[lang];
        }
        utterance.rate = 0.9;
        utterance.pitch = 1;
        window.speechSynthesis.speak(utterance);
    }

    #renderCardContent(text) {
        text = (text ?? "").trim();
        if (text.startsWith("[") && text.endsWith("]")) {
            const inner = text.slice(1, -1).trim();
            const rows = inner.split(";").map(row => row.trim());
            let html = "<table style='width:100%; border-collapse: collapse;'>";
            rows.forEach(row => {
                const cells = row.split(",").map(cell => cell.trim());
                html += "<tr>";
                cells.forEach(cell => { html += `<td style="border: 1px solid #ddd; padding: 2px; text-align: center;">${cell}</td>`; });
                html += "</tr>";
            });
            html += "</table>";
            return html;
        }
        return text;
    }

}
