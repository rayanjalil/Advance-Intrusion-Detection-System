# Phase 2 Evidence

Lab network `192.168.72.0/24` (XX = 72). All terminal screenshots show the hostname in the prompt.

## Addressing

| Hostname | Lab IP / mask | Gateway | MAC | Role |
|---|---|---|---|---|
| BSCS25072-web | 192.168.72.10/24 | none (on-link) | VM1_MAC | VM1: Nginx + frontend |
| BSCS25072-api | 192.168.72.20/24 | none (on-link) | VM2_MAC | VM2: backend + PostgreSQL |

VM1 `ip addr`, `ip link`, `ip route`, `ip neigh`: ![](screenshots/phase2_vm1_ip.png)

VM2 `ip addr`, `ip link`, `ip route`, `ip neigh`: ![](screenshots/phase2_vm2_ip.png)

## Connectivity

Ping VM1 → VM2 and VM2 → VM1: ![](screenshots/phase2_ping.png)

## Name resolution

`/etc/hosts` on VM1 and `ping api.lab.local`: ![](screenshots/phase2_vm1_hosts.png)

## Services

VM2 `sudo ss -tulnp`: gunicorn on 192.168.72.20:8000, PostgreSQL on 127.0.0.1:5432: ![](screenshots/phase2_vm2_ss.png)

VM1 `sudo ss -tulnp`: Nginx on port 80: ![](screenshots/phase2_vm1_ss.png)

Backend running as a systemd service (gunicorn + uvicorn workers), enabled on boot: ![](screenshots/phase2_vm2_service.png)

Nginx running and enabled on VM1: ![](screenshots/vm1_connected.png)

PostgreSQL cluster online and listening on 127.0.0.1:5432 only, app user login over TCP: ![](screenshots/port_listen_successfully.png)

## Integration

Browser on http://192.168.72.10: dashboard loaded through VM1, health shows VM2 hostname and database online: ![](screenshots/vm1_vm2_running_on_ports.png)

Browser network tab: `/me`, `/health` and `/records` all answered 200 through VM1: ![](screenshots/status_ok.png)

Record form submitted and records list showing it: ![](screenshots/phase2_records.png)

Database on VM2 showing the registered user: ![](screenshots/database_of_vm2_succesfully_showing_entry.png)

`curl http://192.168.72.10/api/v1/health` from the laptop, answered by VM2 with `database: true`: ![](screenshots/phase2_curl_health.png)

## Client IP through the proxy

`curl http://192.168.72.10/api/v1/whoami` from the laptop: `client_ip` = 192.168.72.10 (VM1), `x_real_ip` = 192.168.72.1 (laptop): ![](screenshots/phase2_whoami.png)

Backend log on VM2 showing the request coming from 192.168.72.10: ![](screenshots/phase2_backend_log.png)

## Reboot test

After `sudo reboot` of both VMs, with no manual start, the backend and PostgreSQL on VM2 are running: ![](screenshots/phase2_reboot_vm2.png)

Nginx on VM1 is running and the site works again: ![](screenshots/phase2_reboot_vm1.png)