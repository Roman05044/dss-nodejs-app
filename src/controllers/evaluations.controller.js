const evaluationsService = require('../services/evaluations.service');

exports.getMatrix = (req, res) => {
    try { res.json(evaluationsService.getMatrix()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.upsert = (req, res) => {
    try { res.json(evaluationsService.upsert(req.body)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};

exports.bulkUpsert = (req, res) => {
    try { res.json(evaluationsService.bulkUpsert(req.body.evaluations)); }
    catch (e) { res.status(400).json({ error: e.message }); }
};
