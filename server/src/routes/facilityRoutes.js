const express = require('express');
const { listFacilities, createFacility, updateFacilityStatus } = require('../controllers/facilityController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', listFacilities);
router.post('/', protect, authorizeRoles('staff'), createFacility);
router.patch('/:id/status', protect, authorizeRoles('staff'), updateFacilityStatus);

module.exports = router;
