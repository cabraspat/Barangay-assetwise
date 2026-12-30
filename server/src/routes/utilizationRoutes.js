const express = require('express');
const { listUtilization, recordUtilization, returnUtilization } = require('../controllers/utilizationController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', listUtilization);
router.post('/', protect, authorizeRoles('staff'), recordUtilization);
router.patch('/:id/return', protect, authorizeRoles('staff'), returnUtilization);

module.exports = router;
