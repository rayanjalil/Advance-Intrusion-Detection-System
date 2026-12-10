# Phase 2 Answers

**Q3. What is the difference between listening on 127.0.0.1, 0.0.0.0 and a specific IP? Which did you choose for the backend and the database, and why?**

The listening address decides which network interfaces a service accepts connections on.

- **127.0.0.1 (loopback):** only programs on the same machine can connect. Packets from other machines never reach it.
- **0.0.0.0 (all interfaces):** the service accepts connections on every interface the machine has. On our VMs that means the NAT adapter, the host-only adapter and loopback.
- **A specific IP (for example 192.168.XX.20):** the service accepts connections only on the interface that has that address.

Our choices:

- **Backend (gunicorn): 192.168.XX.20:8000.** Nginx on VM1 has to reach the backend over the lab network, so loopback would not work. Binding to 0.0.0.0 would also expose the API on the NAT adapter, which is only meant for apt installs. Binding to the host-only address means the backend is reachable only from the lab network.
- **PostgreSQL: 127.0.0.1:5432** (`listen_addresses = 'localhost'`). The only program that needs the database is the backend, and it runs on the same VM. `pg_hba.conf` also allows the app user only from 127.0.0.1/32 with scram-sha-256. So nobody on the network, not even VM1, can connect to the database directly. Every access has to go through the API, which checks authentication, roles and input.

`sudo ss -tulnp` on VM2 confirms this: gunicorn listens on 192.168.XX.20:8000 and PostgreSQL on 127.0.0.1:5432.

**Q4. Through Nginx, the backend sees 192.168.XX.10 as the client instead of your laptop. Why, and which header carries the real client IP?**

Nginx is a reverse proxy, so one browser request becomes two separate TCP connections:

1. Laptop (192.168.XX.1) to Nginx on VM1 (192.168.XX.10:80).
2. Nginx on VM1 (192.168.XX.10) to the backend on VM2 (192.168.XX.20:8000).

The backend only takes part in the second connection. In that connection the source IP is VM1's address, so `request.client.host` is 192.168.XX.10 and the backend log shows VM1 as the client. The laptop's address exists only in the first connection, which ends at Nginx.

To pass the real client on, Nginx adds HTTP headers to the request it forwards:

- **X-Real-IP:** set to `$remote_addr`, the IP of whoever connected to Nginx. That is the laptop, 192.168.XX.1.
- **X-Forwarded-For:** a list of every address the request has passed through. Each proxy appends the address it received the request from.

Our `/api/v1/whoami` endpoint returns both values. Called through VM1, it shows the client IP as 192.168.XX.10 and X-Real-IP as 192.168.XX.1. The backend should only trust these headers when they come from its own proxy, because any client can send fake headers directly.