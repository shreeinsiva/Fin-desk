# FinDesk backend

## Run the API locally

1. Make sure MongoDB is available and the backend `.env` file contains `MONGO_URI`, `DB_NAME`, and a `JWT_SECRET` of at least 32 characters. Keep `.env` private; use `.env.example` as a template.
2. From this directory, start the HTTP API:

   ```sh
   npm start
   ```

3. Check that it is listening:

   ```text
   http://localhost:4000/health
   ```

   The health endpoint should return `{"status":"ok"}`.

The server maps the frontend's API paths to the existing handlers, including `GET /admin/loans/export`. It binds to `127.0.0.1` by default, accepts the Vite origins on port 3000, and can be configured with `HOST`, `PORT`, and `CORS_ORIGINS`.

The frontend is currently configured with `USE_MOCK` set to `false`. During Vite development, it defaults to `http://localhost:4000`; set `VITE_API_URL` to override that address. For a production build, configure `VITE_API_URL` to the deployed API URL.

## Server route tests

Run the HTTP routing tests without MongoDB:

```sh
npm run test:server
```

The live integration tests use the configured database:

```sh
npm run test:live
```
