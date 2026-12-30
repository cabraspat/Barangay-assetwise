const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../.env');
const envLoad = dotenv.config({ path: envPath });
if (envLoad.error && envLoad.error.code !== 'ENOENT') {
  console.error(`Unable to load server environment file: ${envLoad.error.message}`);
}

const app = require('./app');
const connectDB = require('./config/db');

const configuredPort = process.env.PORT?.trim();
const PORT = configuredPort ? Number(configuredPort) : 5000;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'your_jwt_secret') {
  console.warn('JWT_SECRET is not configured. Set a private JWT_SECRET in the environment before using authentication.');
  if (process.env.NODE_ENV === 'production') process.exit(1);
}

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  console.error(`Invalid PORT value "${process.env.PORT}". Set PORT to a number between 1 and 65535.`);
  process.exit(1);
}

async function startServer() {
  const connected = await connectDB();
  if (!connected && process.env.NODE_ENV === 'production') {
    console.error('Startup stopped because the database is unavailable. Check the MongoDB configuration in your hosting dashboard.');
    process.exitCode = 1;
    return;
  }

  const server = app.listen(PORT, () => {
    console.log(`Barangay AssetWise API listening on port ${PORT}`);
  });
  server.on('error', (error) => {
    console.error(`Unable to listen on port ${PORT}: ${error.message}`);
    process.exitCode = 1;
  });
}

startServer().catch(() => {
  console.error('Unable to start Barangay AssetWise.');
  process.exitCode = 1;
});
