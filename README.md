# NammaNagar

**One Area. One Platform. Everything You Need.**

NammaNagar is a community directory and issue tracker for neighbourhoods, towns and residential societies. Residents find rentals, skilled workers and essentials on a local map. Administrators verify listings, assign reported problems and share repair photos with residents.

![Illustration of the neighbourhood](public/hero.webp)

Built with React, Tailwind CSS, Flask, SQLAlchemy, PostgreSQL, Leaflet and OpenStreetMap. The repository contains editable source, a private-schema PostgreSQL migration, Docker deployment files and integration tests. Opening index.html directly will not run the API.

## Supabase and Render

Use a dedicated Supabase project and a Render Docker web service. No Supabase service-role key belongs in the browser or source code.

1. Apply both migrations in order from `supabase/migrations` once as the database administrator, each in a transaction. Together they create a restricted login called `nammanagar`, a private schema, 17 tables with row-level security, and a location for Vijayanagar, Mysuru. No accounts, directory listings or emergency contacts are seeded by the migration. Leave this schema out of the exposed Data API schemas.
2. Assign the role a strong unique password using a secure database administration tool, for example the interactive psql command `\\password nammanagar`. Use the session pooler host from the Supabase Connect panel and port 5432. Substitute the project reference, pooler host and URL-encoded role password in the connection template below.
3. Create a Render Docker web service using this repository, the main branch and the root Dockerfile. Use the Singapore region, free plan and health check path `/healthz`. Configure these values in Render's environment settings. Generate two independent 32-byte secrets with a password manager or `openssl rand -hex 32`.
4. After the health check succeeds, visit the site's `/#setup` page. Enter OWNER_SETUP_TOKEN from the Render dashboard in the form, together with your chosen administrator email and password. Setup only works until the first super administrator exists. Remove OWNER_SETUP_TOKEN from the Render environment after setup. Assign an area administrator from the super admin dashboard.
5. Check the home page, area selector, account registration and a photo upload. In cloud mode the app stores resized WebP photographs in PostgreSQL and checks access before serving them. Monitor database usage as image volume grows. Database backups must include the private schema.

| Render environment variable | Value |
| --- | --- |
| DATABASE_URL | `postgresql+psycopg://nammanagar.PROJECT_REF:ROLE_PASSWORD@POOLER_HOST:5432/postgres?sslmode=require` |
| SECRET_KEY | Independent signing secret |
| OWNER_SETUP_TOKEN | Independent one-time setup secret |
| CLOUD_MODE | `1` |
| HTTPS | `1` |
| DEMO | `0` |

The Flask backend checks application roles and area membership. Supabase receives database connections through a restricted server role. Application login uses Flask sessions. Database passwords are independent from app passwords. The deployment uses the supplied PORT automatically.

## Start on a Mac

1. Install and open Docker Desktop with Docker Compose v2. Wait for the engine to start.
2. Unzip the archive, then open Terminal in the extracted `NammaNagar` directory.
3. Run the command below. The first build needs internet access.

```bash
bash start.sh
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The launcher creates a local .env with random secrets if it is absent, builds the app, waits for PostgreSQL, prepares the schema and starts Gunicorn. The demo runs on the loopback interface. Select **Login** to use the one-click demo accounts.

| Role | Email | Home area |
| --- | --- | --- |
| Resident | resident@demo.test | Vijayanagar |
| Service Provider | provider@demo.test | Vijayanagar |
| Property Owner | owner@demo.test | Vijayanagar |
| Area Admin | admin@demo.test | Vijayanagar |
| Area Admin | admin2@demo.test | Jayanagar |
| Super Admin | super@demo.test | Platform-wide access |

All demo accounts use **Neighbour@123**. The sample people, reports, contact numbers, place records and photographs are fictional. The map uses real geography. Sample contact links are disabled. Never use this database or these credentials for public deployment.

Run `docker compose logs -f web` to inspect logs. Run `docker compose stop` to pause and `docker compose start` to resume. Rerun `bash start.sh` after source changes. Data and uploads persist in separate named volumes. Change PORT in .env if port 8000 is taken. Do not change POSTGRES_PASSWORD on an existing volume without changing the matching database role password.

## Walkthrough

- **Discover** – Use the location pill to select Vijayanagar, Mysuru or Jayanagar, Bengaluru. The selection persists on this browser. A signed-in resident can also set a home area. Search for “grocery stores”, “plumbers” or a complaint ID. The directory filters the selected area's records in the browser. Use Near me and the radius filter for straight-line distances. Distances initially use the area centre.
- **Report and resolve** – Use separate browser profiles for resident and administrator. Report a problem, allow GPS or click the map, submit and copy the SN identifier. Similar active reports in the same category within roughly 60 metres trigger a warning. Confirm only when distinct. In the area dashboard, select a complaint, assign the department, choose priority and status, add a public note, attach an after-repair photo if available and post. A note is mandatory for all status changes, including rejection. The resident can refresh or wait for the next 30-second update while the page is visible and dialogs are closed. The bell shows the latest 100 messages. Complaint pins are red for unresolved or rejected, orange for work in progress and green for resolved.
- **List a property** – As owner, open Rental Rooms and add a rental with up to three images. The area administrator opens Awaiting approval, selects the listing and saves an approval or a rejection with a reason. Use My Listings to edit, mark occupied or remove a property. Owner and provider edits return a listing to review.
- **Offer a service** – As provider, open Local Services and add a profile. After approval, another signed-in user can call, open WhatsApp, review or send an enquiry. Enquiries arrive in the provider's in-app inbox with the sender's email. Ten-digit WhatsApp numbers default to country code 91. Use an international number for other countries.
- **Manage a neighbourhood** – The dashboard includes the area map, statistics, status chart, activity, listings and publication tools. Add announcements and facilities there. Under Emergency Contacts, an administrator must independently verify the contact with the relevant authority before checking verification. A user submission stays private until an admin reviews and saves it. Unverified contacts cannot be called from the UI. No real emergency directory is bundled.
- **Add a neighbourhood** – Sign in, open the area picker and register an area. The super admin approves it under Area registrations, then creates an Area Admin or edits a user's permissions to assign that area. Administrators manage one assigned area per account. The super admin can manage all areas. A fresh non-demo setup starts without an area. The initial super admin can request and approve the first area.
- **Suggestions and preferences** – Share an idea from Community → Community Suggestions. An admin reviews it before publication. Find theme and language controls in the footer. Kannada and Hindi cover primary resident navigation, search, account and complaint controls. Some labels, errors and administrative forms remain English. User content is kept as entered.

## Native setup without Docker

Use Python 3.12, PostgreSQL 16 and, for frontend development, Node.js 22.12+ or 24. For example on Apple Silicon with Homebrew, install and start PostgreSQL with the following commands.

```bash
brew install postgresql@16 python@3.12
brew services start postgresql@16
export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
createuser --pwprompt smart
createdb --owner=smart neighbourhood
```

Use a new password containing only hexadecimal characters for the example connection URL. Generate one with `openssl rand -hex 24`. Run these commands from the project directory.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
openssl rand -hex 32
```

Edit .env before continuing. Replace the SECRET_KEY placeholder with the last command's output. Replace both password placeholders with the password you chose. Set DEMO to 1 only for an isolated demo. For an existing database use a full SQLAlchemy URL of the form `postgresql+psycopg://user:password@host:5432/database`. Use a dedicated database and percent-encode special characters in URL credentials.

```bash
flask --app app init-db
flask --app app run --host 127.0.0.1 --port 8000
```

Visit [http://127.0.0.1:8000](http://127.0.0.1:8000). The downloadable archive includes a prebuilt frontend. For a Git clone, run npm ci and npm run build before starting Flask. To change the UI, install dependencies from the lockfile and start Vite in a second terminal. Its development server proxies /api and /media to Flask on port 8000.

```bash
npm ci
npm run dev
# Rebuild dist after edits
npm run build
```

## Environment settings

| Name | Meaning |
| --- | --- |
| SECRET_KEY | Required random signing secret, at least 32 characters. Use independent values per deployment. |
| POSTGRES_PASSWORD | Compose database password. Use random hex for direct interpolation. |
| DATABASE_URL | Native Flask connection string. Compose automatically builds a URL targeting the db container. |
| DEMO | 1 enables demo login shortcuts and seeds a completely empty database. 0 prompts for the first super admin on initialization. |
| HTTPS | 1 sets secure session cookies. Use 0 only for local HTTP testing. |
| PORT | Compose host port. Default 8000. |
| UPLOAD_DIR | Writable persistent directory for re-encoded images. Defaults to uploads locally and /app/uploads in Docker. |

No external API key is needed. Maps request tiles from [OpenStreetMap](https://www.openstreetmap.org/copyright). An internet connection is needed for street imagery. GPS requires user permission and a secure context such as HTTPS or localhost. Manual coordinates remain available. Keep attribution visible and follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). For significant traffic configure a suitable tile service in src/Maps.jsx and the matching image origin in the Flask content security policy.

## Alternative deployment on a Linux host with a local PostgreSQL container

1. Use a fresh project directory and a distinct Compose project name for live data. Install Docker Engine and the Compose plugin. Point your domain at the host. Keep the database private.
2. Copy .env.example to .env, generate separate secrets, set DEMO=0 and HTTPS=1, and restrict file permissions with `chmod 600 .env`. Do this before starting. Never reuse demo volumes. Set `export COMPOSE_PROJECT_NAME=smart_live` for all production Compose commands.
3. Run `bash start.sh` from an interactive terminal. The initial database command prompts for the super admin email and password. For an automated rollout, run the interactive initialization once as a separate release task. The site binds to 127.0.0.1.
4. Use a TLS reverse proxy. For example, install Caddy on the host and replace the sample domain below in its Caddyfile. Allow inbound HTTPS and the HTTP traffic required by your certificate provider.

```caddy
neighbourhood.example.org {
    reverse_proxy 127.0.0.1:8000
}
```

5. Visit your HTTPS domain, sign in, create and approve your first area, assign its administrator and populate verified information. Check the API with `curl -f https://YOUR-DOMAIN/api/start`. Recheck permissions with a second account before opening access.
6. Back up the PostgreSQL database and photo volume together. For example, run `docker compose exec -T db pg_dump -U smart -Fc neighbourhood > backup.dump` and `docker compose cp web:/app/uploads ./photos-backup`. Protect backups and rehearse restoration. The CLI creates missing tables. It does not migrate existing columns. Apply reviewed schema migrations before future model changes.

For managed PostgreSQL use the Dockerfile independently with DATABASE_URL, SECRET_KEY, DEMO=0, HTTPS=1 and a persistent mount writable by UID 10001. Run `flask --app app init-db` in that environment before starting the web service. The included filesystem upload store targets one host.

## Tests

Run on a development database with schema creation rights. The integration suite creates and removes a unique temporary schema, using a temporary upload directory. It does not drop your application tables.

```bash
source .venv/bin/activate
pip install -r requirements-dev.txt
python -m pytest -q
```

The browser suite **writes sample data**. Run it only against a disposable, English-language demo with the default seed. Run the server in one terminal, then run the following commands in a second terminal with the virtual environment active.

```bash
python -m playwright install chromium
python tests/browser_smoke.py
```

Set APP_URL if the demo is on another port. The browser suite supplies mock GPS coordinates and blocks external map tiles to avoid automated tile traffic. Check street imagery separately by opening Area Map in a browser.

## Project structure and operating limits

- app.py implements the Flask API, login sessions, authorization, request validation, image handling, moderation and schema initialization. models.py defines the relationships. seed.py adds fictional data only in demo mode. catalog.json is the shared category and role list.
- src/ contains React views, forms, Leaflet controls, translations and styles. public/ contains original generated demo artwork and the logo. dist/ contains the compiled site. Font licenses are included.
- Public reports expose text, coordinates, photos and administrator replies. Worker assignments are restricted to authorized administrators. Use only material suitable for public display. Directory phone numbers for owners and providers require login. Emergency verification is a manual administrator decision.
- This is a single-host implementation with a browser-filtered area directory. For large deployments add server-side pagination, shared object storage, a retention job for unreferenced uploads, and monitoring. Registration currently has no email verification or self-service password reset. Before a public rollout review moderation, privacy, proxy-level rate limits, database permissions and backup policies. Real SMS, email delivery, automatic dispatch and live emergency-service integrations are outside this build.
