const mongoose = require('mongoose');

function safeErrorMessage(error) {
  return String(error?.message || error).replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, '[MongoDB URI redacted]');
}

async function connectDB() {
  const MONGODB_URI = process.env.MONGODB_URI?.trim();

  if (!MONGODB_URI || MONGODB_URI === 'your_mongodb_atlas_uri') {
    console.warn('MongoDB is not configured. Add a valid MONGODB_URI to server/.env; database-backed routes will be unavailable.');
    return false;
  }

  try {
    await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
    return true;
  } catch (error) {
    console.error(`MongoDB connection failed: ${safeErrorMessage(error)}`);
    console.warn('The API will remain available for local development, but database-backed routes may fail until MongoDB is reachable.');
    return false;
  }
}

mongoose.connection.on('error', (error) => {
  console.error(`MongoDB connection error: ${safeErrorMessage(error)}`);
});

module.exports = connectDB;
