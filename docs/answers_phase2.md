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

## Q1. Subnet Addressing & Direct vs. Default Gateway Routing
### Direct Answer
* **Network Address:** `192.168.72.0`
* **Broadcast Address:** `192.168.72.255`
* **Usable Host Addresses:** `254` (`192.168.72.1` through `192.168.72.254`)

### How to Write / Explanation
A `/24` prefix uses a `255.255.255.0` subnet mask, giving $2^8 = 256$ total addresses where `.0` is the network ID, `.255` is the directed broadcast address, and the remaining `254` addresses are usable hosts.

To decide whether to send a packet directly or via a gateway, VM1 applies its subnet mask (`255.255.255.0`) to both the destination IP and its own IP (`192.168.72.10`):
* If `(destination_IP & mask) == (192.168.72.10 & mask)` (inside `192.168.72.0/24`, such as VM2 at `192.168.72.20` or the host at `192.168.72.1`), VM1 treats the destination as **on-link**, resolves its MAC address via ARP, and sends the frame directly.
* If the destination is outside `192.168.72.0/24`, the host normally forwards to a default gateway—here the host-only adapter has no gateway (`none (on-link)`), while any internet/package traffic uses the NAT interface if configured.

---

## Q2. Linux Name Resolution (`/etc/nsswitch.conf`) & DNS Changes
### Direct Answer
Linux resolves hostnames in the order listed on the `hosts:` line in `/etc/nsswitch.conf`—typically checking local name files like `/etc/hosts` (`files`) first before querying name servers/resolvers (`dns` or `resolve`).

### How to Write / Explanation
When an application looks up a name such as `api.lab.local`, the Name Service Switch reads `/etc/nsswitch.conf` and queries sources from left to right (`files` before `dns`/`resolve`), stopping once a matching source answers (subject to action rules like `[!UNAVAIL=return]`).

If a DNS server is introduced:
* Names not hardcoded in `/etc/hosts` can be resolved centrally from DNS records/zones rather than editing `/etc/hosts` on every machine.
* DNS search domains and forwarders can resolve internal/external names dynamically, while `files` still wins first if `files` appears ahead of `dns` in `/etc/nsswitch.conf`.

---

## Q5. Why the Browser Never Talks Directly to VM2
### Direct Answer
All browser traffic goes through VM1 so the frontend and `/api/` calls stay **same-origin**, allowing relative URLs (`/api/v1/...`) across both local Vite dev and VM Nginx deployment without hardcoding VM2's IP or configuring CORS.

### How to Write / Explanation
Using relative paths (`/api/v1/...`) lets Vite proxy `/api` during local development on the laptop and lets Nginx on VM1 proxy `/api/` to VM2 in deployment using the exact same frontend code. Keeping the browser pointed solely at VM1 also centralizes entry at the web tier and keeps backend/database services isolated behind the reverse proxy.