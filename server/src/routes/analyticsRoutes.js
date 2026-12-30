const express = require('express');
const { getAnalyticsSummary } = require('../controllers/utilizationController');

const router = express.Router();

router.get('/summary', getAnalyticsSummary);

module.exports = router;
