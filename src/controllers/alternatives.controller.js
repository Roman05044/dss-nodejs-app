const alternativesService = require('../services/alternatives.service');

exports.getAll = (req, res) => {
    try { res.json(alternativesService.getAll()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.create = (req, res) => {
    try { res.status(201).json(alternativesService.create(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.update = (req, res) => {
    try { res.json(alternativesService.update(parseInt(req.params.id), req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.delete = (req, res) => {
    try { res.json(alternativesService.delete(parseInt(req.params.id))); }
    catch (e) { res.status(400).json({ error: e.message }); }
};
