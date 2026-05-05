const express = require('express');
const router = express.Router();

const altCtrl = require('../controllers/alternatives.controller');
const critCtrl = require('../controllers/criteria.controller');
const evalCtrl = require('../controllers/evaluations.controller');
const expCtrl = require('../controllers/experts.controller');
const rulesCtrl = require('../controllers/rules.controller');
const analysisCtrl = require('../controllers/analysis.controller');

router.get('/alternatives', altCtrl.getAll);
router.post('/alternatives', altCtrl.create);
router.put('/alternatives/:id', altCtrl.update);
router.delete('/alternatives/:id', altCtrl.delete);

router.get('/criteria', critCtrl.getAll);
router.post('/criteria', critCtrl.create);
router.put('/criteria/:id', critCtrl.update);
router.delete('/criteria/:id', critCtrl.delete);
router.post('/criteria/normalize', critCtrl.normalize);

router.get('/evaluations/matrix', evalCtrl.getMatrix);
router.post('/evaluations', evalCtrl.upsert);
router.post('/evaluations/bulk', evalCtrl.bulkUpsert);

router.get('/experts/assessments', expCtrl.getAssessments);
router.post('/experts/import', expCtrl.upload, expCtrl.importCSV);
router.post('/experts/reconcile', expCtrl.reconcile);
router.post('/experts/apply-weights', expCtrl.applyAsWeights);

router.get('/thresholds', rulesCtrl.getThresholds);
router.post('/thresholds', rulesCtrl.upsertThreshold);
router.delete('/thresholds/:id', rulesCtrl.deleteThreshold);
router.get('/thresholds/apply', rulesCtrl.applyThresholds);

router.get('/rules', rulesCtrl.getRules);
router.post('/rules', rulesCtrl.createRule);
router.delete('/rules/:id', rulesCtrl.deleteRule);
router.patch('/rules/:id/toggle', rulesCtrl.toggleRule);

router.post('/analysis/calculate', analysisCtrl.calculate);
router.post('/analysis/calculate-all', analysisCtrl.calculateAll);
router.post('/analysis/sensitivity', analysisCtrl.sensitivity);
router.post('/analysis/explain', analysisCtrl.explain);

router.get('/scenarios', analysisCtrl.getScenarios);
router.post('/scenarios', analysisCtrl.saveScenario);
router.delete('/scenarios/:id', analysisCtrl.deleteScenario);
router.post('/scenarios/compare', analysisCtrl.compareScenarios);

module.exports = router;
