# Phase 2 Evidence

Lab network `192.168.72.0/24` (XX = 72). All terminal screenshots show the hostname in the prompt.

## Addressing

| Hostname | Lab IP / mask | Gateway | MAC (enp0s8) | Role |
|---|---|---|---|---|
| BSCS25072-web | 192.168.72.10/24 | none (on-link) | 08:00:27:d4:4c:ea | VM1: Nginx + frontend |
| BSCS25072-api | 192.168.72.20/24 | none (on-link) | 08:00:27:6a:6a:c1 | VM2: backend + PostgreSQL |

On both VMs the lab network is an on-link route (`192.168.72.0/24 dev enp0s8 proto kernel scope link`). The only default route is through the NAT adapter (`default via 10.0.2.2 dev enp0s3`), which is used for apt installs only.

VM1 `ping`, `ip addr`, `ip link`, `ip route`, `ip neigh`: ![](screenshots/vm-ip.png)

VM2 `ping`, `ip addr`, `ip link`, `ip route`, `ip neigh`: ![](screenshots/vm2-ip.png)

## Connectivity

Ping VM1 → VM2: ![](screenshots/vm1-ping-to-vm2.png)

Ping VM2 → VM1: ![](screenshots/vm2-ping-to-vm1.png)

## Name resolution

`/etc/hosts` on VM1 maps `api.lab.local` to 192.168.72.20, then `ping api.lab.local` and `curl http://api.lab.local:8000/api/v1/health`: ![](screenshots/vm1-hosts.png)

## Services

VM2 `sudo ss -tulnp`: gunicorn on 192.168.72.20:8000, PostgreSQL on 127.0.0.1:5432: ![](screenshots/-tulnp_vm2.png)

VM1 `sudo ss -tulnp`: Nginx on 0.0.0.0:80: ![](screenshots/-tulnp_vm1.png)

Backend running as a systemd service (gunicorn with uvicorn workers, bound to 192.168.72.20:8000), enabled on boot: ![](screenshots/phase2-vm2-service-gunicorn.png)

Nginx running and enabled on VM1: ![](screenshots/vm1_connected.png)

PostgreSQL 16 cluster online, listening on 127.0.0.1:5432 only, app user login over TCP: ![](screenshots/port_listen_successfully.png)

## Integration

Browser on http://192.168.72.10: dashboard loaded through VM1, health shows VM2's hostname and database online: ![](screenshots/vm1_vm2_running_on_ports.png)

Browser network tab: `/me`, `/health` and `/records` all answered 200 through VM1: ![](screenshots/status_ok.png)

Record submitted from the form and shown in the records list: ![](screenshots/records.png)

Database on VM2 showing the registered user: ![](screenshots/database_of_vm2_succesfully_showing_entry.png)

`curl -i http://192.168.72.10/api/v1/health` from the laptop: answered through Nginx (`Server: nginx`) by VM2 (`hostname: BSCS25072-api`, `database: true`): ![](screenshots/curl-health-ok.png)

## Client IP through the proxy

`curl -i http://192.168.72.10/api/v1/whoami` from the laptop: `client_ip` = 192.168.72.10 (VM1, the proxy), `x_real_ip` and `x_forwarded_for` = 192.168.72.1 (the laptop): ![](screenshots/whoami-ph2.png)

Backend log on VM2: every request, including `GET /api/v1/whoami`, comes from 192.168.72.10: ![](screenshots/backend-log.png)

## Reboot test

After `sudo reboot` of both VMs, with no manual start, the backend (gunicorn) and PostgreSQL on VM2 are running and listening again: ![](screenshots/vm2-reboot.png)

Nginx on VM1 is running again after the reboot: ![](screenshots/vm1-reboot.png)

## Done when

- [x] Frontend works against the backend on the laptop
- [x] VMs ping each other and show correct static IPs and hostnames
- [x] http://192.168.72.10 loads the app; login, form and records list work
- [x] Health check through VM1 shows VM2 answered with `database: true`
- [x] Backend and PostgreSQL come back by themselves after a VM reboot
- [x] All screenshots show the hostname in the prompt