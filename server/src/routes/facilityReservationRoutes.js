const express = require('express');
const { listReservations, createReservation, updateReservationStatus } = require('../controllers/facilityController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', listReservations);
router.post('/', protect, authorizeRoles('staff'), createReservation);
router.patch('/:id/status', protect, authorizeRoles('staff'), updateReservationStatus);

module.exports = router;
