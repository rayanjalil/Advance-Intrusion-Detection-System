# Phase 3 Evidence (Docker)

Lab network `192.168.72.0/24` (XX = 72). Docker VM `BSCS25072-docker` = 192.168.72.30, three containers on the user-defined bridge `lab-net`: `web` (nginx, publishes 443), `api` (FastAPI/gunicorn, 8000, not published), `db` (postgres:16, 5432, not published). All terminal screenshots show the hostname in the prompt.

## VM vs Docker comparison (6.2)

| Aspect | Two VMs (Phase 2–3) | Docker containers |
|---|---|---|
| IP assignment | Each VM gets a static IP set by hand on the lab adapter via netplan (VM1 `.10`, VM2 `.20`, Docker VM `.30`), fixed by the admin. | Docker's built-in IPAM assigns each container an IP automatically from the `lab-net` bridge subnet when it starts, and it can change across restarts. |
| Name resolution | Names resolve from manually maintained `/etc/hosts` entries on each VM (e.g. `api.lab.local → 192.168.72.20`); there is no DNS server. | Docker's embedded DNS on the user-defined `lab-net` resolves service names (`api`, `db`) to their current container IPs automatically. |
| Isolation / firewalling | Isolation is enforced at the OS level by UFW on each VM (default deny incoming, explicit allows per port and source). | Isolation comes from network namespaces on the `lab-net` bridge — only the published port (443) is reachable — and published ports bypass UFW, which is why UFW is not used on the Docker VM. |
| How a port is exposed | A service binds to the VM's IP and port and is reachable on the network only if UFW permits it (Nginx `:443`, gunicorn on VM2 `:8000`). | A port is reachable only if published in `docker-compose.yml` (`"443:443"`), which installs an iptables DNAT rule; unpublished ports (`8000`, `5432`) are reachable only inside `lab-net`. |
| Start-up time and resources | Each VM boots a full guest OS (kernel, systemd, all services), so it is slower to start and heavier (5.3 s boot via `systemd-analyze` and 4 GB RAM allocated, measured on our Docker VM as a comparable Ubuntu Server VM). | Containers share the host kernel and start in about a second, using far less memory (web ~7 MB, api ~133 MB, db ~27 MB from `docker stats`, ~167 MB total). |

## Containers running

`docker compose ps` — `web` published on 443, `api` (8000) and `db` (5432) with no host mapping: ![](screenshots/docker-compose-ps.png)

## Network and name resolution (4.3)

`docker network ls` and `docker network inspect lab-net` — subnet, gateway and each container's IP: ![](screenshots/docker-network-inspect.png)

`docker exec <web> getent hosts api` and `... getent hosts db` — names resolve to container IPs: ![](screenshots/docker-getent.png)

`ip addr show` — the Docker bridge interface for `lab-net`: ![](screenshots/docker-bridge-ipaddr.png)

`sudo iptables -t nat -L -n -v` — the DOCKER chain with the DNAT rule for 443: ![](screenshots/docker-iptables-nat.png)

## Port isolation (4.3)

`nmap` on the Docker VM against 192.168.72.30: 443 (and 22 for SSH) open, 80, 8000 and 5432 closed: ![](screenshots/docker-nmap-blocked.png)

`nc -vz` from another machine (the Mac, which reaches the VM at its NAT-side address 192.168.64.2): 443 succeeds, 8000 and 5432 are refused: ![](screenshots/docker-nmap-blocked2.png)

## TLS and health

`openssl s_client -connect 192.168.72.30:443` — negotiated **TLS 1.3**, cipher **TLS_AES_256_GCM_SHA384**, self-signed cert (CN/SAN `bscs25072-docker`, 192.168.72.30): ![](screenshots/docker-tls-sclient.png)

`curl --cacert docker/certs/web.crt https://bscs25072-docker/api/v1/health` (no `-k`, hostname checked) — succeeds, returning `database:true`: ![](screenshots/docker-cacert-hostname.png)

## Rate limit and auth

Curl loop of 20 logins against `/api/v1/auth/login` — first few pass, then `429`: ![](screenshots/docker-ratelimit-429.png)

401 and 403 from the application: `/api/v1/auth/me` without a token returns 401, and `/api/v1/admin/users` as a logged-in normal user returns 403: ![](screenshots/docker-auth-401-403.png)
