const rulesService = require('../services/rules.service');

exports.getThresholds = (req, res) => {
    try { res.json(rulesService.getThresholds()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.upsertThreshold = (req, res) => {
    try { res.json(rulesService.upsertThreshold(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.deleteThreshold = (req, res) => {
    try { rulesService.deleteThreshold(parseInt(req.params.id)); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.applyThresholds = (req, res) => {
    try { res.json(rulesService.applyThresholds()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.getRules = (req, res) => {
    try { res.json(rulesService.getRules()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.createRule = (req, res) => {
    try { res.status(201).json(rulesService.createRule(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.deleteRule = (req, res) => {
    try { rulesService.deleteRule(parseInt(req.params.id)); res.json({ ok: true }); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.toggleRule = (req, res) => {
    try { res.json(rulesService.toggleRule(parseInt(req.params.id))); }
    catch (e) { res.status(400).json({ error: e.message }); }
};
