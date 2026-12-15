# FlowTracker backend (unfinished)

An unfinished Express, TypeScript and PostgreSQL API for FlowTracker. **It does not compile and is not used by the front end**, which runs on sample data.

What is here:

- `src/server.ts`: Express setup with Helmet, CORS, rate limiting and a `/api/health` endpoint. It imports route modules that do not exist yet (`auth`, `issues`, `collections`, `users`, `libraries`, `ils`, `third-party`), plus `middleware/` and `database/connection`.
- `src/routes/metrics.ts` and `src/services/metricsService.ts`: reporting queries.
- `database/schema.sql`: a PostgreSQL schema for libraries, users, collections, issues and status history.
- `env.example`: the environment variables the server expects. Copy it to `.env` for local work; never commit `.env`.

To finish it, the missing modules would need to be written and `npx tsc --noEmit` would need to pass.
