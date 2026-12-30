const mongoose = require('mongoose');
const Asset = require('../models/Asset');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listAssets(req, res, next) {
  try {
    const filter = {};
    if (req.query.availableToBorrow === 'true') {
      filter.availableQuantity = { $gt: 0 };
      filter.condition = { $nin: ['Damaged', 'Unserviceable'] };
    }
    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      filter.category = req.query.category.trim();
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.$or = [{ productId: search }, { itemDescription: search }];
    }
    const assets = await Asset.find(filter)
      .select('productId itemDescription category totalQuantity availableQuantity condition acquisitionDate createdAt')
      .sort({ category: 1, productId: 1 });
    return res.json({ assets });
  } catch (error) {
    return next(error);
  }
}

async function getAsset(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid asset ID.' });
  }
  try {
    const asset = await Asset.findById(req.params.id);
    if (!asset) return res.status(404).json({ message: 'Asset not found.' });
    return res.json({ asset });
  } catch (error) {
    return next(error);
  }
}

async function createAcquisition(req, res, next) {
  try {
    const { productId, itemDescription, category, quantity, acquisitionDate } = req.body || {};
    const normalizedProductId = typeof productId === 'string' ? productId.trim().toUpperCase() : '';
    const normalizedDescription = typeof itemDescription === 'string' ? itemDescription.trim() : '';
    const normalizedCategory = typeof category === 'string' ? category.trim() : '';
    const parsedQuantity = Number(quantity);

    if (!normalizedProductId || !normalizedDescription || !normalizedCategory) {
      return res.status(400).json({ message: 'Product ID, item description, and category are required.' });
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      return res.status(400).json({ message: 'Quantity must be a positive whole number.' });
    }

    const date = acquisitionDate ? new Date(acquisitionDate) : new Date();
    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({ message: 'Acquisition date must be a valid date.' });
    }

    const updateExisting = () => Asset.findOneAndUpdate(
      { productId: normalizedProductId },
      {
        $inc: { totalQuantity: parsedQuantity, availableQuantity: parsedQuantity },
        $set: { acquisitionDate: date },
      },
      { new: true, runValidators: true },
    );

    let asset = await updateExisting();
    if (!asset) {
      let created = false;
      try {
        asset = await Asset.create({
          productId: normalizedProductId,
          itemDescription: normalizedDescription,
          category: normalizedCategory,
          totalQuantity: parsedQuantity,
          availableQuantity: parsedQuantity,
          acquisitionDate: date,
        });
        created = true;
      } catch (error) {
        // Another acquisition may have created this productId after the initial lookup.
        if (error.code !== 11000) throw error;
        asset = await updateExisting();
        if (!asset) throw error;
      }
      return res.status(created ? 201 : 200).json({
        asset,
        message: created ? 'Asset acquisition recorded.' : 'Asset quantity updated.',
      });
    }

    return res.status(200).json({ asset, message: 'Asset quantity updated.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listAssets, getAsset, createAcquisition };
