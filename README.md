# Barangay AssetWise

Initial MERN foundation for managing Barangay Hulo equipment and facilities.

## Requirements

- Node.js 18 or newer
- A MongoDB connection string (MongoDB Atlas or local MongoDB)

## Run the API

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env`, then set `MONGODB_URI` to your database connection string and replace `JWT_SECRET` with a long, private random value. Start the API:

```bash
npm run dev
```

The API listens on `http://localhost:5000`. Check `http://localhost:5000/api/health` for its health status.
The API starts even when MongoDB is not configured or temporarily unavailable; the console and `/api/health` report the database as disconnected/degraded until a valid `MONGODB_URI` is available.

Authentication endpoints are `POST /api/auth/register`, `POST /api/auth/login`, and `GET /api/auth/me`. Send the returned token to protected endpoints as `Authorization: Bearer <token>`.

## Run the client

In another terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite. The API helper uses `http://localhost:5000` by default; set `VITE_API_BASE_URL` in `client/.env` to change it.
For local development, Vite proxies `/api` requests to `http://localhost:5000`. Copy `client/.env.example` to `client/.env` and set `VITE_API_PROXY_TARGET` if your API listens on a different port.
