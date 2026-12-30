const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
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
  res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? 'ok' : 'degraded',
    service: 'Barangay AssetWise API',
    database: databaseConnected ? 'connected' : 'disconnected',
  });
});

const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON request.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid request data.' });
  }
  console.error('Request failed:', error.name || 'Error');
  return res.status(500).json({ message: 'Unable to complete the request. Please try again.' });
});

module.exports = app;
