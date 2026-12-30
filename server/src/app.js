const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const authRoutes = require('./routes/authRoutes');
const assetRoutes = require('./routes/assetRoutes');
const utilizationRoutes = require('./routes/utilizationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const procurementRoutes = require('./routes/procurementRoutes');
const facilityRoutes = require('./routes/facilityRoutes');
const facilityReservationRoutes = require('./routes/facilityReservationRoutes');

const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use('/api/auth', authRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/utilization', utilizationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/procurement', procurementRoutes);
app.use('/api/facilities', facilityRoutes);
app.use('/api/facility-reservations', facilityReservationRoutes);

app.get('/api/health', (_req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: databaseConnected ? 'ok' : 'degraded',
    service: 'Barangay AssetWise API',
    database: databaseConnected ? 'connected' : 'disconnected',
  });
});

module.exports = app;
