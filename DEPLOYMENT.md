# Deployment Runbook

Bright Victory Academy attendance platform (Fastify API + React SPA + MySQL + Redis).

## Prerequisites

- Docker 24+ and Docker Compose v2
- A host with ports 80/443 open (TLS via Caddy) or an existing reverse proxy
- DNS `A`/`AAAA` record pointing at the host

## 1. Configure environment

```bash
cp .env.example .env
```

Set at minimum for production:

| Variable | Notes |
| --- | --- |
| `NODE_ENV` | `production` |
| `DB_ROOT_PASSWORD`, `DB_PASSWORD` | strong, unique values |
| `JWT_ACCESS_SECRET` | unique value, 32+ characters |
| `PROD_FRONTEND_URL` | public https origin, e.g. `https://attendance.example.com` |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | required for password-reset email |
| `REDIS_URL` | required in production (shared rate limiting) |
| `TRUST_PROXY` | `1` when behind nginx/Caddy (default in compose) |
| `METRICS_TOKEN` | enables the protected `/api/metrics` endpoint |
| `SEED_ADMIN_PASSWORD`, `SEED_TEACHER_PASSWORD` | 12+ chars, only needed for seeding |
| `DOMAIN`, `ACME_EMAIL` | only for `docker-compose.tls.yml` |

The backend refuses to boot in production when secrets, `FRONTEND_URL`, `SMTP_HOST`, or
`REDIS_URL` are missing or use the documented placeholder values.

## 2. Start the stack

```bash
# Without the bundled TLS proxy (you terminate TLS upstream):
docker compose up -d --build

# With the bundled Caddy TLS proxy:
docker compose -f docker-compose.yml -f docker-compose.tls.yml up -d --build
```

Migrations run automatically on backend start. Verify:

```bash
curl -fsS http://127.0.0.1:3000/api/health      # or through the web proxy
docker compose ps
```

## 3. Bootstrap initial data (one-time)

The seed step is intentionally manual so default credentials are never created
silently. It is idempotent and skips if any user already exists.

```bash
docker compose run --rm backend sh -c \
  'node dist-node/src/database/migrate.js && node dist-node/src/database/seed.js'
```

In production the seed requires `SEED_ADMIN_PASSWORD` and `SEED_TEACHER_PASSWORD`
(12+ chars). Rotate the seeded passwords immediately after first login.

## 4. Metrics and monitoring

- Health: `GET /api/health` (checks database connectivity).
- Metrics: `GET /api/metrics` (Prometheus text format). In production it returns
  `404` unless `METRICS_TOKEN` is set; once set, scrape with:

  ```yaml
  scrape_configs:
    - job_name: bva-backend
      metrics_path: /api/metrics
      authorization:
        credentials: <METRICS_TOKEN>
      static_configs:
        - targets: ['backend-host:3000']
  ```

- Logs are structured JSON in production (`docker compose logs -f backend`).
  Forward them to your log aggregator and alert on 5xx rates, healthcheck
  failures, and cron failure log lines (`Attendance monitor failed`,
  `Auth cleanup failed`).

## 5. Backups

```bash
./ops/backup-db.sh                 # writes backups/bva-<timestamp>.sql.gz, prunes >14d
./ops/restore-db.sh backups/<file>.sql.gz
```

Schedule `ops/backup-db.sh` daily (e.g. cron `0 2 * * *`) and copy backups off-host.
Test a restore on a staging database before relying on it.

## 6. Upgrades and rollback

```bash
./ops/backup-db.sh
git pull
docker compose build
docker compose up -d
docker compose ps
```

Rollback: check out the previous commit/tag, rebuild and `up -d`. Migrations are
forward-only — restore the pre-upgrade backup if a migration must be reverted.

## 7. Pre-launch checklist

- [ ] `.env` is not committed and contains no placeholder secrets
- [ ] `TRUST_PROXY` matches the actual proxy hop count (not `true`)
- [ ] TLS terminates at Caddy/upstream and HSTS is served
- [ ] `SEED_*` passwords rotated after first login
- [ ] SMTP delivery of password-reset email verified
- [ ] `METRICS_TOKEN` set and monitoring/alerting wired up
- [ ] Daily backups scheduled and a restore tested
- [ ] `npm test`, `npm run typecheck`, and `npm run build` pass in CI
