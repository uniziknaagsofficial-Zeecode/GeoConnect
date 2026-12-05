# GeoConnect — Geophysics Departmental Academic & Community Platform

Full-stack TypeScript platform (React 19 + Vite 8 + Express 4 + PostgreSQL 16 + Gemini AI) featuring a role-segregated **3-Portal Gateway**:

- **Student Portal** (`/student`): Self-registration (enters Admin approval queue) & student sign-in.
- **Lecturer Portal** (`/lecturer`): Faculty sign-in (accounts provisioned by Departmental Admin).
- **Admin Portal** (`/admin`): Departmental governance, registration approvals, lecturer creation, moderation & audit logs.

## Run Locally

**Prerequisites:** Node.js 20+ and PostgreSQL 16 (either local Postgres or Docker).

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env.local` from the template:**
   ```bash
   cp .env.example .env.local
   ```
   Set `DATABASE_URL` (matches the bundled `docker-compose.yml` on port `5434` by default) and `GEMINI_API_KEY`.

3. **Start PostgreSQL (via Docker, or use your local Postgres):**
   ```bash
   npm run docker:up
   ```
   *(Uses host port `5434` so it won't conflict with Postgres instances on `5432` or `5433`.)*

4. **Start the app:**
   ```bash
   npm run dev
   ```
   Schema migration, initial Super Admin provisioning (`ADMIN_EMAIL` / `ADMIN_PASSWORD`, default dev credentials logged on first startup), and baseline Geophysics department seed data run automatically on startup.

5. **Open GeoConnect:**
   - Portal Gateway: http://localhost:3000
   - Student Portal: http://localhost:3000/student
   - Lecturer Portal: http://localhost:3000/lecturer
   - Admin Portal: http://localhost:3000/admin
   - Health Check: http://localhost:3000/api/v1/health
# GeoConnect
