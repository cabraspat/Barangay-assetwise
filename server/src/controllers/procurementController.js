const Asset = require('../models/Asset');
const UtilizationLog = require('../models/UtilizationLog');

const LOOKBACK_DAYS = 90;
const TARGET_COVER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const PRIORITY_ORDER = { Critical: 0, High: 1, Moderate: 2, Healthy: 3 };

function classifyAsset(asset, demand) {
  const dailyDemand = demand.quantityUsed / LOOKBACK_DAYS;
  const daysOfCover = dailyDemand > 0 ? asset.availableQuantity / dailyDemand : null;
  const utilizationRatio = asset.totalQuantity > 0
    ? demand.quantityUsed / asset.totalQuantity
    : (demand.quantityUsed > 0 ? Infinity : 0);
  const unusableCondition = ['Damaged', 'Unserviceable'].includes(asset.condition);

  let priority = 'Healthy';
  let reason = 'Current stock and recent borrowing demand appear steady.';
  if (asset.condition === 'Unserviceable') {
    priority = 'Critical';
    reason = 'This item is marked unserviceable; plan replacement procurement.';
  } else if (asset.condition === 'Damaged') {
    priority = 'Critical';
    reason = 'This item is marked damaged; review repair or replacement procurement.';
  } else if (asset.availableQuantity === 0) {
    priority = 'Critical';
    reason = 'No units are currently available for barangay use.';
  } else if (asset.condition === 'Low Stock' || (daysOfCover !== null && daysOfCover <= 14)) {
    priority = 'High';
    reason = asset.condition === 'Low Stock'
      ? 'The inventory record is marked low stock.'
      : `Current stock covers about ${Math.max(0, Math.floor(daysOfCover))} days at recent demand.`;
  } else if ((daysOfCover !== null && daysOfCover <= TARGET_COVER_DAYS) || utilizationRatio >= 1) {
    priority = 'Moderate';
    reason = utilizationRatio >= 1
      ? 'Recent 90-day use is at least equal to the current total stock.'
      : `Current stock covers about ${Math.floor(daysOfCover)} days at recent demand.`;
  } else if (demand.quantityUsed > 0) {
    reason = `Recent use averages ${Math.ceil(dailyDemand * 30)} unit(s) per month; stock is currently adequate.`;
  }

  const minimumBuffer = unusableCondition
    ? Math.ceil(asset.totalQuantity * 0.5)
    : Math.ceil(asset.totalQuantity * 0.25);
  const demandBuffer = Math.ceil(dailyDemand * TARGET_COVER_DAYS);
  const targetStock = Math.max(1, minimumBuffer, demandBuffer);
  let suggestedReorderQuantity = Math.max(0, targetStock - asset.availableQuantity);
  if (priority !== 'Healthy' && suggestedReorderQuantity === 0) suggestedReorderQuantity = 1;

  return {
    asset: {
      id: asset._id,
      productId: asset.productId,
      itemDescription: asset.itemDescription,
      category: asset.category,
    },
    currentStock: {
      totalQuantity: asset.totalQuantity,
      availableQuantity: asset.availableQuantity,
      condition: asset.condition,
    },
    demand: {
      periodDays: LOOKBACK_DAYS,
      quantityUsed: demand.quantityUsed,
      borrowingRecords: demand.borrowingRecords,
      estimatedUnitsPerMonth: Math.ceil(dailyDemand * 30),
      daysOfCover: daysOfCover === null ? null : Math.floor(daysOfCover),
    },
    priority,
    suggestedReorderQuantity,
    reason,
  };
}

async function getRecommendations(_req, res, next) {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - LOOKBACK_DAYS * DAY_MS);
    const [assets, recentDemand] = await Promise.all([
      Asset.find().sort({ category: 1, productId: 1 }).lean(),
      UtilizationLog.aggregate([
        {
          $match: {
            $or: [
              { borrowedAt: { $gte: since } },
              { borrowedAt: { $exists: false }, recordedAt: { $gte: since } },
            ],
          },
        },
        {
          $group: {
            _id: '$assetId',
            quantityUsed: { $sum: '$quantityUsed' },
            borrowingRecords: { $sum: 1 },
          },
        },
      ]),
    ]);

    const demandByAssetId = new Map(recentDemand.map((row) => [String(row._id), row]));
    const recommendations = assets
      .map((asset) => classifyAsset(asset, demandByAssetId.get(String(asset._id)) || { quantityUsed: 0, borrowingRecords: 0 }))
      .sort((left, right) => PRIORITY_ORDER[left.priority] - PRIORITY_ORDER[right.priority]
        || right.demand.quantityUsed - left.demand.quantityUsed
        || left.asset.productId.localeCompare(right.asset.productId));

    const prioritySummary = recommendations.reduce((summary, item) => {
      summary[item.priority] += 1;
      return summary;
    }, { Critical: 0, High: 0, Moderate: 0, Healthy: 0 });

    return res.json({
      generatedAt: now,
      lookbackDays: LOOKBACK_DAYS,
      prioritySummary,
      recommendations,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getRecommendations };
