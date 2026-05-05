const analysisService = require('../services/analysis.service');

exports.calculate = (req, res) => {
    try {
        const { method, customWeights } = req.body;
        res.json(analysisService.calculate(method, customWeights));
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.calculateAll = (req, res) => {
    try { res.json(analysisService.calculateAllMethods(req.body.customWeights)); }
    catch (e) { res.status(500).json({ error: e.message }); }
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
