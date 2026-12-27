# Phase 3 Security Evidence

## Summary
- **VM1 (`BSCS25072-web`, `192.168.72.10`):** Self-signed TLS certificate (`/etc/nginx/certs/web.crt`, `web.key`), Nginx HTTPS on `443` (TLSv1.2/TLSv1.3), HTTP `80` -> `301` redirect, login rate limiting (`429` after initial `400` probes), UFW active (default deny incoming, `22/tcp` from `192.168.72.1`, `80/tcp` and `443/tcp` open).
- **VM2 (`BSCS25072-api`, `192.168.72.20`):** `aids-api.service` active (`COOKIE_SECURE=true` in `/opt/aids/.env`), UFW active (default deny incoming, `22/tcp` from `192.168.72.1`, `8000/tcp` from `192.168.72.10`, no rule for `5432`).
- **Proxy Trust Note:** Omitted `--forwarded-allow-ips` on Gunicorn `ExecStart` because Gunicorn with `UvicornWorker` does not accept that CLI flag directly; kept the service running and verified `/api/v1/health` end-to-end.
- **Scope & Hygiene:** Application code, Docker files, and `frontend/package-lock.json` kept untouched; `web.key`, `web.crt`, and `.env` excluded from Git.

## Firewall Test Table

| Test | From | To | Expected | Observed |
|---|---|---|---|---|
| HTTPS request | Laptop | VM1:443 | Allowed | Allowed (`200 OK` on `/api/v1/health`, TLSv1.3) |
| API connection | Laptop | VM2:8000 | Blocked | Blocked (`filtered` in `nmap` from WSL) |
| API connection | VM1 | VM2:8000 | Allowed | Allowed (proxied `/api/v1/health` returned `BSCS25072-api`, `database: true`) |
| DB connection | Laptop | VM2:5432 | Not reachable | Not reachable (`filtered` in `nmap` from WSL) |
| DB connection | VM1 | VM2:5432 | Not reachable | Not reachable (`nc -zv` timed out, `exit=1`) |
| DB connection | VM2 (backend) | localhost:5432 | Allowed | Allowed (`database: true` in `/api/v1/health`) |
| Any other port | Laptop | VM1:8080 (`nc -vz`) | Blocked | Blocked (`nc -zv` timed out, `exit=1`) |

## Break-and-Fix Log (Section 5)
| # | Injected By | Fixed By | Fault | Time Taken | Tools / Order |
|---|---|---|---|---|---|
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |
| 4 | | | | | |
| 5 | | | | | |
| 6 | | | | | |
