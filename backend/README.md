# Smart Plant Care Dashboard – Backend

Flask backend that powers the Smart Plant Care Dashboard project. Supports device registration for ESP32 nodes, historical telemetry storage, alerting, and admin diagnostics.

## Prerequisites (macOS)

- Python 3.10+
- PostgreSQL (install with `brew install postgresql@16`)
- OpenWeatherMap API key

Start PostgreSQL after installation:

```bash
brew services start postgresql
createdb smartplantdb
```

## Setup

```bash
cd /Users/sreyasree/Documents/New\ SPCS/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # update secrets and API keys
```

### Environment variables

- `DATABASE_URL` – PostgreSQL connection string  
- `JWT_SECRET_KEY` – strong random secret for signing JWTs  
- `OPENWEATHER_API_KEY` – OpenWeatherMap API key (`https://openweathermap.org/`)  
- `ADMIN_SECRET` – shared secret for admin-only endpoints  
- `DEVICE_TOKEN_PEPPER` *(optional)* – adds entropy for device token hashing  
- `FLASK_ENV` – typically `development`

## Running the Application

```bash
export FLASK_APP=backend.app
flask --app backend.app:create_app run --debug
```

Initialise tables using SQLAlchemy if no migrations are configured:

```bash
flask --app backend.app create_app init-db
```

> **Note:** `db.create_all()` is convenient for development only. Adopt Alembic migrations for production deployments and schema changes.

## Key Features

- **Device security:** per-device token generated on registration, hashed with optional pepper, validated on every telemetry POST via `x-device-token`.
- **Ownership model:** devices can only be claimed once; reassignment requires admin intervention.
- **Telemetry:** stored historically with efficient indexes, provides `/api/data/<esp_id>` and `/api/data/<esp_id>/latest`.
- **Alerts:** server-side threshold evaluation with debounce, auto-resolve when values normalise, accessible via `/api/alerts`.
- **Weather:** cached OpenWeatherMap integration (10-minute TTL, graceful fallback with warning message).
- **Admin diagnostics:** read-only inspection of users and devices guarded by `x-admin-secret`.
- **Device lifecycle:** assign/deallocate/unlink helpers ensure plant/device ownership stays consistent.

## Device Token Handling

- Registration returns a single-use `device_token`. Store securely on the device.
- Tokens rotate on re-registration; the server only stores hashed values.
- For local debugging, log tokens carefully and avoid committing them.

## Alert Behaviour

- Uses plant-specific thresholds when provided, otherwise defaults (e.g., soil moisture minimum 30%).
- Only one active alert per `(device, alert_type)` until resolved.
- Alerts automatically resolve when metrics fall back into safe ranges and are re-surfaced as unread.

## Admin Secret

- Send `x-admin-secret: <ADMIN_SECRET>` header to access `/api/admin/*`.
- Destructive admin endpoints are intentionally disabled. Obtain explicit confirmation before uncommenting scaffolds such as telemetry purging.

## Testing Endpoints

Use the VS Code REST Client file `test_endpoints.http`. Update `{{BASE_URL}}`, JWT tokens, and device tokens before sending requests. The file covers the typical flow: user registration, login, garden creation, plant creation, device registration/assignment, telemetry ingestion, weather lookup, and admin queries.

## Maintenance Notes

- Consider scheduling PostgreSQL `VACUUM`/`ANALYZE` jobs if telemetry grows rapidly.
- Add Alembic migrations before deploying beyond development.
- Monitor telemetry volume and enable the commented telemetry purge endpoint (with approvals) if storage pressure becomes an issue.


