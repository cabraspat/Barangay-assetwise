const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const UtilizationLog = require('../models/UtilizationLog');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function stockCondition(asset) {
  if ((asset.unserviceableQuantity || 0) > 0) return 'Unserviceable';
  if ((asset.damagedQuantity || 0) > 0) return 'Damaged';
  if (asset.condition === 'Damaged' || asset.condition === 'Unserviceable') return asset.condition;
  const isLow = asset.availableQuantity === 0
    || (asset.totalQuantity > 0 && asset.availableQuantity / asset.totalQuantity <= 0.2);
  if (isLow) return 'Low Stock';
  return asset.condition === 'Low Stock' ? 'Good' : asset.condition;
}

function regexEscape(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function returnError(res, error, next) {
  if (error instanceof HttpError) return res.status(error.status).json({ message: error.message });
  return next(error);
}

async function listUtilization(req, res, next) {
  try {
    const filter = {};
    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      if (req.query.status === 'active') {
        filter.status = { $in: ['Borrowed', 'In Use'] };
      } else if (['Borrowed', 'Returned', 'In Use'].includes(req.query.status)) {
        filter.status = req.query.status;
      } else {
        return res.status(400).json({ message: 'Status must be Borrowed, Returned, In Use, or active.' });
      }
    }
    if (typeof req.query.assetId === 'string' && mongoose.isValidObjectId(req.query.assetId)) {
      filter.assetId = req.query.assetId;
    }
    if (typeof req.query.productId === 'string' && req.query.productId.trim()) {
      filter.productId = req.query.productId.trim().toUpperCase();
    }
    if (typeof req.query.borrowerContact === 'string' && req.query.borrowerContact.trim()) {
      filter.borrowerContact = new RegExp(regexEscape(req.query.borrowerContact.trim()), 'i');
    }
    if (typeof req.query.returnCondition === 'string' && req.query.returnCondition.trim()) {
      const returnCondition = req.query.returnCondition.trim();
      if (returnCondition === 'NeedsFollowUp') {
        filter.returnCondition = { $in: ['Damaged', 'Unserviceable'] };
      } else if (['Good', 'Damaged', 'Unserviceable'].includes(returnCondition)) {
        filter.returnCondition = returnCondition;
      } else {
        return res.status(400).json({ message: 'Return condition must be Good, Damaged, Unserviceable, or NeedsFollowUp.' });
      }
    }
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = new RegExp(regexEscape(req.query.search.trim()), 'i');
      filter.$or = [{ productId: search }, { borrowerOrPurpose: search }, { borrowerContact: search }];
    }
    const utilizations = await UtilizationLog.find(filter)
      .sort({ borrowedAt: -1, recordedAt: -1 })
      .populate('assetId', 'productId itemDescription category availableQuantity totalQuantity condition');
    return res.json({ utilizations });
  } catch (error) {
    return next(error);
  }
}

async function recordUtilization(req, res, next) {
  const { assetId, productId, borrowerOrPurpose, borrowerContact, quantityUsed, status, borrowedAt, dueDate } = req.body || {};
  const purpose = typeof borrowerOrPurpose === 'string' ? borrowerOrPurpose.trim() : '';
  const contact = typeof borrowerContact === 'string' ? borrowerContact.trim() : '';
  const quantity = Number(quantityUsed);
  const normalizedProductId = typeof productId === 'string' ? productId.trim().toUpperCase() : '';

  if (!purpose) return res.status(400).json({ message: 'Borrower or purpose is required.' });
  if (typeof borrowerContact !== 'undefined' && typeof borrowerContact !== 'string') {
    return res.status(400).json({ message: 'Borrower contact must be text.' });
  }
  if (contact.length > 120) return res.status(400).json({ message: 'Borrower contact must be 120 characters or fewer.' });
  if (!Number.isInteger(quantity) || quantity < 1) {
    return res.status(400).json({ message: 'Quantity used must be a positive whole number.' });
  }
  if (status && !['Borrowed', 'In Use'].includes(status)) {
    return res.status(400).json({ message: 'New utilization status must be Borrowed or In Use.' });
  }
  if (!((typeof assetId === 'string' && mongoose.isValidObjectId(assetId)) || normalizedProductId)) {
    return res.status(400).json({ message: 'A valid assetId or productId is required.' });
  }

  const date = borrowedAt ? new Date(borrowedAt) : new Date();
  if (Number.isNaN(date.getTime())) return res.status(400).json({ message: 'Borrowed date must be valid.' });
  if (!dueDate) return res.status(400).json({ message: 'Expected return date is required.' });
  const expectedReturn = new Date(dueDate);
  if (Number.isNaN(expectedReturn.getTime())) return res.status(400).json({ message: 'Expected return date must be valid.' });
  if (expectedReturn <= date) return res.status(400).json({ message: 'Expected return date must be after the borrowed date and time.' });

  const assetSelector = typeof assetId === 'string' && mongoose.isValidObjectId(assetId)
    ? { _id: assetId }
    : { productId: normalizedProductId };
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const asset = await Asset.findOneAndUpdate(
        {
          ...assetSelector,
          availableQuantity: { $gte: quantity },
          condition: { $nin: ['Damaged', 'Unserviceable'] },
        },
        { $inc: { availableQuantity: -quantity } },
        { new: true, session, runValidators: true },
      );

      if (!asset) {
        const existingAsset = await Asset.findOne(assetSelector).session(session);
        if (!existingAsset) throw new HttpError(404, 'Asset not found.');
        if (['Damaged', 'Unserviceable'].includes(existingAsset.condition)) {
          throw new HttpError(409, 'This asset cannot be utilized while marked damaged or unserviceable.');
        }
        throw new HttpError(409, `Insufficient available quantity. Only ${existingAsset.availableQuantity} unit(s) are available.`);
      }

      asset.condition = stockCondition(asset);
      await asset.save({ session });

      const [utilization] = await UtilizationLog.create([{
        assetId: asset._id,
        productId: asset.productId,
        borrowerOrPurpose: purpose,
        borrowerContact: contact,
        quantityUsed: quantity,
        status: status || 'Borrowed',
        borrowedAt: date,
        dueDate: expectedReturn,
      }], { session });
      result = { asset, utilization };
    });

    return res.status(201).json({ ...result, message: 'Utilization recorded and available quantity updated.' });
  } catch (error) {
    return returnError(res, error, next);
  } finally {
    await session.endSession();
  }
}

async function returnUtilization(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid utilization ID.' });

  const { returnCondition = 'Good', returnNotes = '' } = req.body || {};
  if (!['Good', 'Damaged', 'Unserviceable'].includes(returnCondition)) {
    return res.status(400).json({ message: 'Return condition must be Good, Damaged, or Unserviceable.' });
  }
  if (typeof returnNotes !== 'string' || returnNotes.length > 1000) {
    return res.status(400).json({ message: 'Return notes must be text no longer than 1000 characters.' });
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const utilization = await UtilizationLog.findOne({
        _id: req.params.id,
        status: { $in: ['Borrowed', 'In Use'] },
      }).session(session);

      if (!utilization) {
        const existingLog = await UtilizationLog.findById(req.params.id).session(session);
        if (!existingLog) throw new HttpError(404, 'Utilization record not found.');
        throw new HttpError(409, 'This utilization record has already been returned.');
      }

      const asset = await Asset.findById(utilization.assetId).session(session);
      if (!asset) throw new HttpError(409, 'The linked asset no longer exists.');

      const nonUsableQuantity = (asset.damagedQuantity || 0) + (asset.unserviceableQuantity || 0);
      const returnCapacity = Math.max(0, asset.totalQuantity - asset.availableQuantity - nonUsableQuantity);
      const quantityClassified = Math.min(utilization.quantityUsed, returnCapacity);
      if (quantityClassified < utilization.quantityUsed && returnCondition !== 'Good') {
        throw new HttpError(409, 'There is not enough unclassified asset quantity to record this return condition. Reconcile the asset quantities first.');
      }

      if (returnCondition === 'Good') {
        asset.availableQuantity += quantityClassified;
      } else if (returnCondition === 'Damaged') {
        asset.damagedQuantity = (asset.damagedQuantity || 0) + quantityClassified;
      } else {
        asset.unserviceableQuantity = (asset.unserviceableQuantity || 0) + quantityClassified;
      }
      asset.condition = stockCondition(asset);
      utilization.status = 'Returned';
      utilization.returnedAt = new Date();
      utilization.returnCondition = returnCondition;
      utilization.returnNotes = returnNotes.trim();

      await asset.save({ session });
      await utilization.save({ session });
      result = {
        asset,
        utilization,
        quantityRestored: returnCondition === 'Good' ? quantityClassified : 0,
        quantityClassifiedAsNonUsable: returnCondition === 'Good' ? 0 : quantityClassified,
      };
    });

    return res.json({ ...result, message: 'Utilization marked returned and available quantity restored.' });
  } catch (error) {
    return returnError(res, error, next);
  } finally {
    await session.endSession();
  }
}

async function getAnalyticsSummary(_req, res, next) {
  try {
    const [assetTotals] = await Asset.aggregate([
      {
        $group: {
          _id: null,
          totalAssets: { $sum: 1 },
          totalUnits: { $sum: '$totalQuantity' },
          availableUnits: { $sum: '$availableQuantity' },
          lowStockCount: { $sum: { $cond: [{ $eq: ['$condition', 'Low Stock'] }, 1, 0] } },
          damagedCount: { $sum: { $cond: [{ $in: ['$condition', ['Damaged', 'Unserviceable']] }, 1, 0] } },
        },
      },
    ]);

    const [utilizationAnalytics] = await UtilizationLog.aggregate([
      {
        $lookup: {
          from: Asset.collection.name,
          localField: 'assetId',
          foreignField: '_id',
          as: 'asset',
        },
      },
      { $unwind: { path: '$asset', preserveNullAndEmptyArrays: true } },
      {
        $facet: {
          counts: [{
            $group: {
              _id: null,
              totalUtilizations: { $sum: 1 },
              activeUtilization: {
                $sum: { $cond: [{ $in: ['$status', ['Borrowed', 'In Use']] }, 1, 0] },
              },
            },
          }],
          byCategory: [
            { $group: {
              _id: { $ifNull: ['$asset.category', 'Unknown'] },
              totalRecords: { $sum: 1 },
              activeCount: { $sum: { $cond: [{ $in: ['$status', ['Borrowed', 'In Use']] }, 1, 0] } },
              returnedCount: { $sum: { $cond: [{ $eq: ['$status', 'Returned'] }, 1, 0] } },
              quantityUsed: { $sum: '$quantityUsed' },
            } },
            { $sort: { activeCount: -1, quantityUsed: -1, _id: 1 } },
          ],
          byAsset: [
            { $group: {
              _id: '$assetId',
              productId: { $first: '$productId' },
              itemDescription: { $first: '$asset.itemDescription' },
              category: { $first: '$asset.category' },
              totalRecords: { $sum: 1 },
              activeCount: { $sum: { $cond: [{ $in: ['$status', ['Borrowed', 'In Use']] }, 1, 0] } },
              returnedCount: { $sum: { $cond: [{ $eq: ['$status', 'Returned'] }, 1, 0] } },
              quantityUsed: { $sum: '$quantityUsed' },
            } },
            { $sort: { activeCount: -1, quantityUsed: -1, productId: 1 } },
          ],
        },
      },
    ]);

    const utilizationCounts = utilizationAnalytics?.counts?.[0] || {};
    return res.json({
      summary: {
        totalAssets: assetTotals?.totalAssets || 0,
        totalUnits: assetTotals?.totalUnits || 0,
        availableUnits: assetTotals?.availableUnits || 0,
        lowStockCount: assetTotals?.lowStockCount || 0,
        damagedCount: assetTotals?.damagedCount || 0,
        totalUtilizations: utilizationCounts.totalUtilizations || 0,
        activeUtilization: utilizationCounts.activeUtilization || 0,
      },
      utilizationByCategory: utilizationAnalytics?.byCategory || [],
      utilizationByAsset: utilizationAnalytics?.byAsset || [],
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listUtilization, recordUtilization, returnUtilization, getAnalyticsSummary };
