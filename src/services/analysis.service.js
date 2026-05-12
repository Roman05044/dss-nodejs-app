const { queryAll, queryOne, execSql } = require('../repository/db');

class AnalysisService {
    calculate(method = 'SAW', customWeights = null) {
        const alts = queryAll('SELECT * FROM alternatives ORDER BY id');
        const crits = queryAll('SELECT * FROM criteria ORDER BY id');
        const evals = queryAll('SELECT * FROM evaluations');

        if (customWeights) {
            crits.forEach(c => { if (customWeights[c.id] !== undefined) c.weight = customWeights[c.id]; });
        }

        const minMax = {};
        crits.forEach(c => {
            const values = evals.filter(e => e.criterion_id === c.id).map(e => e.value);
            minMax[c.id] = values.length ? { max: Math.max(...values), min: Math.min(...values) } : { max: 1, min: 0 };
        });

        const results = alts.map(alt => {
            let score = method === 'WPM' ? 1 : 0;
            const details = [];

            crits.forEach(crit => {
                const evalObj = evals.find(e => e.alternative_id === alt.id && e.criterion_id === crit.id);
                const val = evalObj ? evalObj.value : 0;
                let normVal = 0;
                if (minMax[crit.id].max !== minMax[crit.id].min) {
                    normVal = crit.type === 'maximize'
                        ? (val - minMax[crit.id].min) / (minMax[crit.id].max - minMax[crit.id].min)
                        : (minMax[crit.id].max - val) / (minMax[crit.id].max - minMax[crit.id].min);
                } else { normVal = 1; }

                details.push({ criterion: crit.name, weight: crit.weight, raw: val, normalized: parseFloat(normVal.toFixed(4)), contribution: parseFloat((normVal * crit.weight).toFixed(4)) });

                switch (method) {
                    case 'SAW': score += normVal * crit.weight; break;
                    case 'WPM': score *= Math.pow(normVal || 0.001, crit.weight); break;
                    case 'MIN': score = score === 0 ? normVal * crit.weight : Math.min(score, normVal * crit.weight); break;
                }
            });
            return { id: alt.id, name: alt.name, description: alt.description, score: parseFloat(score.toFixed(6)), details };
        });

        results.sort((a, b) => b.score - a.score);
        results.forEach((r, i) => r.rank = i + 1);
        return results;
    }

    calculateAllMethods(customWeights = null) {
        return { SAW: this.calculate('SAW', customWeights), WPM: this.calculate('WPM', customWeights), MIN: this.calculate('MIN', customWeights) };
    }

    sensitivityAnalysis(criterionId, steps = 10) {
        const criteria = queryAll('SELECT * FROM criteria ORDER BY id');
        const targetCrit = criteria.find(c => c.id === criterionId);
        if (!targetCrit) throw new Error('Критерій не знайдено');

        const results = [];
        for (let i = 0; i <= steps; i++) {
            const w = i / steps;
            const remaining = 1 - w;
            const otherCrits = criteria.filter(c => c.id !== criterionId);
            const otherTotal = otherCrits.reduce((s, c) => s + c.weight, 0);
            const customWeights = { [criterionId]: w };
            otherCrits.forEach(c => { customWeights[c.id] = otherTotal > 0 ? (c.weight / otherTotal) * remaining : remaining / otherCrits.length; });
            const calc = this.calculate('SAW', customWeights);
            results.push({ weight: parseFloat(w.toFixed(2)), rankings: calc.map(r => ({ name: r.name, score: r.score, rank: r.rank })) });
        }
        return { criterion: targetCrit.name, criterion_id: criterionId, data: results };
    }

    generateExplanation(results, method, appliedRules = []) {
        if (!results.length) return 'Немає альтернатив для аналізу.';
        const best = results[0];
        const names = { SAW: 'адитивної згортки (SAW)', WPM: 'мультиплікативної згортки (WPM)', MIN: 'обережної згортки (MIN)' };
        let text = `🏆 РЕКОМЕНДАЦІЯ СИСТЕМИ\n\nЗа методом ${names[method] || method} найкращою альтернативою є "${best.name}" з інтегральною оцінкою ${best.score.toFixed(4)}.\n\n`;
        if (best.details?.length) {
            const sorted = [...best.details].sort((a, b) => b.contribution - a.contribution);
            text += `📊 Ключові критерії:\n`;
            sorted.forEach((d, i) => { text += `  ${i + 1}. ${d.criterion} (вага: ${d.weight}, внесок: ${d.contribution})\n`; });
        }
        if (results.length > 1) {
            const diff = best.score - results[1].score;
            text += `\n📈 Перевага над "${results[1].name}": ${diff.toFixed(4)}`;
            if (diff < 0.05) text += ` (незначна — рекомендується додатковий аналіз)`;
        }
        if (appliedRules.length) {
            text += `\n\n📋 Застосовані правила:\n`;
            appliedRules.forEach(r => { text += `  • ${r.rule}\n`; });
        }
        return text;
    }

    getScenarios() { return queryAll('SELECT * FROM scenarios ORDER BY created_at DESC'); }

    saveScenario({ name, description = '', weights_json }) {
        execSql('INSERT INTO scenarios (name, description, weights_json) VALUES (?, ?, ?)',
            [name, description, JSON.stringify(weights_json)]);
        const result = queryOne('SELECT last_insert_rowid() as id');
        return queryOne('SELECT * FROM scenarios WHERE id = ?', [result.id]);
    }

    deleteScenario(id) { execSql('DELETE FROM scenarios WHERE id = ?', [id]); }

    compareScenarios(scenarioIds) {
        const results = {};
        for (const id of scenarioIds) {
            const scenario = queryOne('SELECT * FROM scenarios WHERE id = ?', [id]);
            if (!scenario) continue;
            const key = `${scenario.name} (ID: ${scenario.id})`;
            results[key] = this.calculate('SAW', JSON.parse(scenario.weights_json));
        }
        return results;
    }
}

module.exports = new AnalysisService();
