const express = require('express');
const { listAssets, getAsset, createAcquisition } = require('../controllers/assetController');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', listAssets);
router.post('/', protect, authorizeRoles('staff'), createAcquisition);
router.get('/:id', getAsset);

module.exports = router;
