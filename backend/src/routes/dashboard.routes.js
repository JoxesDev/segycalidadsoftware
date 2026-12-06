const express = require('express');
const dashboardController = require('../controllers/dashboard.controller');
const { authenticate } = require('../middlewares/auth');

const router = express.Router();

router.get('/', authenticate, dashboardController.getDashboardSummary);

module.exports = router;
