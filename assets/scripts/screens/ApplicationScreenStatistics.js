//=============================================================================
// ApplicationScreenStatistics.js
//
// Controls the statistics screen: loads a deck and delegates to Statistics to
// calculate and render the summary.
//=============================================================================
import { Card } from '../game/Card.js';
import { Persistence } from '../data/Persistence.js';
import { Statistics } from '../data/Statistics.js';

export class ApplicationScreenStatistics {

    constructor(logger = null) {
        this.logger = logger;
    }

    show(name, language) {
        const dataset = new Persistence(name, language, this.logger).loadDataset();
        const cards = dataset.filter(item => item instanceof Card);
        const stats = Statistics.calculate(cards);
        document.getElementById("gameMenu").classList.add("hidden");
        document.getElementById("statsArea").classList.remove("hidden");
        document.getElementById("statsTitle").innerText = `${language} ${name} Statistics`;
        document.getElementById("statsContent").innerHTML = Statistics.render(stats);
    }

}
