class AnalyticsService {
    constructor(repo) {
        this.repo = repo;
    }

    async calculate(method = 'SAW') {
        const alts = await this.repo.all("SELECT * FROM alternatives");
        const crits = await this.repo.all("SELECT * FROM criteria");
        const evals = await this.repo.all("SELECT * FROM evaluations");

        const minMax = {};
        crits.forEach(c => {
            const values = evals.filter(e => e.criterion_id === c.id).map(e => e.value);
            minMax[c.id] = { max: Math.max(...values), min: Math.min(...values) };
        });

        const results = alts.map(alt => {
            let score = method === 'SAW' ? 0 : 1; 
            
            crits.forEach(crit => {
                const evalObj = evals.find(e => e.alternative_id === alt.id && e.criterion_id === crit.id);
                const val = evalObj ? evalObj.value : 0;
                
                let normVal = 0;
                if (crit.type === 'maximize') {
                    normVal = val / minMax[crit.id].max;
                } else {
                    normVal = minMax[crit.id].min / val;
                }

                if (method === 'SAW') {
                    score += normVal * crit.weight;
                } else if (method === 'WPM') {
                    score *= Math.pow(normVal, crit.weight);
                }
            });

            return { name: alt.name, score: parseFloat(score.toFixed(4)) };
        });

        results.sort((a, b) => b.score - a.score);
        return results;
    }

    generateExplanation(bestAlt, method) {
        return `\nПОЯСНЕННЯ РІШЕННЯ:\nСистема рекомендує обрати альтернативу "${bestAlt.name}".\nВона отримала найвищу інтегральну оцінку ${bestAlt.score} за методом ${method} враховуючи нормалізовані значення критеріїв та їхні ваги. Це свідчить про найкращий баланс між вигодами та витратами серед усіх варіантів.`;
    }

    drawChart(results) {
        console.log("\n=== ВІЗУАЛІЗАЦІЯ РЕЙТИНГУ ===");
        const maxScore = results[0].score;
        results.forEach(r => {
            const bars = '█'.repeat(Math.round((r.score / maxScore) * 20));
            console.log(`${r.name.padEnd(12)} | ${bars} ${r.score}`);
        });
    }
}

module.exports = AnalyticsService;