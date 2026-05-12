const analysisService = require('../services/analysis.service');
const rulesService = require('../services/rules.service');

exports.calculate = (req, res) => {
    try {
        const { method, customWeights } = req.body;
        const rawResults = analysisService.calculate(method, customWeights);
        const { results, appliedRules } = rulesService.applyRules(rawResults);
        results.sort((a, b) => b.score - a.score);
        results.forEach((r, i) => r.rank = i + 1);
        res.json({ results, appliedRules });
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.calculateAll = (req, res) => {
    try {
        const all = analysisService.calculateAllMethods(req.body.customWeights);
        const methods = {};
        const allAppliedRules = [];
        for (const [method, rawResults] of Object.entries(all)) {
            const { results, appliedRules } = rulesService.applyRules(rawResults);
            results.sort((a, b) => b.score - a.score);
            results.forEach((r, i) => r.rank = i + 1);
            methods[method] = results;
            if (appliedRules.length && !allAppliedRules.length) allAppliedRules.push(...appliedRules);
        }
        res.json({ methods, appliedRules: allAppliedRules });
    } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.sensitivity = (req, res) => {
    try {
        const { criterion_id, steps } = req.body;
        res.json(analysisService.sensitivityAnalysis(parseInt(criterion_id), steps || 10));
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.explain = (req, res) => {
    try {
        const { results, method, appliedRules } = req.body;
        res.json({ explanation: analysisService.generateExplanation(results, method, appliedRules) });
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.getScenarios = (req, res) => {
    try { res.json(analysisService.getScenarios()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.saveScenario = (req, res) => {
    try { res.status(201).json(analysisService.saveScenario(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.deleteScenario = (req, res) => {
    try { analysisService.deleteScenario(parseInt(req.params.id)); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.compareScenarios = (req, res) => {
    try { res.json(analysisService.compareScenarios(req.body.ids)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};
