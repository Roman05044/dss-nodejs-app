const criteriaService = require('../services/criteria.service');

exports.getAll = (req, res) => {
    try { res.json(criteriaService.getAll()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.create = (req, res) => {
    try { res.status(201).json(criteriaService.create(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.update = (req, res) => {
    try { res.json(criteriaService.update(parseInt(req.params.id), req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.delete = (req, res) => {
    try { res.json(criteriaService.delete(parseInt(req.params.id))); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.normalize = (req, res) => {
    try { res.json(criteriaService.normalizeWeights()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};
