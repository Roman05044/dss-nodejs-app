const expertsService = require('../services/experts.service');
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });

exports.upload = upload.single('file');

exports.importCSV = (req, res) => {
    try {
        if (!req.file) throw new Error('Файл не завантажено');
        const csvContent = req.file.buffer.toString('utf-8');
        const result = expertsService.importCSV(csvContent);
        res.json(result);
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.getAssessments = (req, res) => {
    try { res.json(expertsService.getAssessments()); }
    catch (e) { res.status(500).json({ error: e.message }); }
};

exports.reconcile = (req, res) => {
    try {
        const { method } = req.body;
        res.json(expertsService.reconcile(method));
    } catch (e) { res.status(400).json({ error: e.message }); }
};

exports.applyAsWeights = (req, res) => {
    try {
        const { results } = req.body;
        res.json(expertsService.applyAsWeights(results));
    } catch (e) { res.status(400).json({ error: e.message }); }
};
