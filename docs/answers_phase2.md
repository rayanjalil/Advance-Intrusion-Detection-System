# Phase 2 Answers

Lab network: `192.168.72.0/24` (XX = 72, from roll number BSCS25072).
VM1 `BSCS25072-web` = 192.168.72.10, VM2 `BSCS25072-api` = 192.168.72.20, host adapter = 192.168.72.1.

**Q1. What are the network address, broadcast address and number of usable hosts of your subnet? How does VM1 decide between sending directly and sending to the default gateway?**

- **Network address:** 192.168.72.0
- **Broadcast address:** 192.168.72.255
- **Usable hosts:** 2^8 − 2 = 254 (192.168.72.1 to 192.168.72.254)

A /24 mask (255.255.255.0) leaves 8 host bits, so there are 256 addresses. The first (.0) names the network and the last (.255) is the broadcast, which leaves 254 for hosts.

VM1 decides with its routing table (`ip route`), using the longest matching prefix. The host-only adapter has the on-link route `192.168.72.0/24 dev enp0s8 proto kernel scope link src 192.168.72.10`. Any destination inside 192.168.72.0/24, like VM2 (.20) or the laptop (.1), matches this route. VM1 then sends **directly**: it finds the destination's MAC address with ARP (visible in `ip neigh`) and puts the frame on the link. Any destination outside the subnet does not match, so it falls to the default route. On our VMs the default route goes through the NAT adapter (enp0s3) and is only used for internet access such as `apt install`. The lab adapter has no gateway on purpose.

**Q2. In what order does Linux look up names (/etc/nsswitch.conf)? What would change with a DNS server?**

The `hosts:` line in `/etc/nsswitch.conf` sets the order, from left to right. On Ubuntu it is typically `hosts: files mdns4_minimal [NOTFOUND=return] dns`. So `files` (`/etc/hosts`) is checked first, then mDNS for `.local` names, then DNS through systemd-resolved. The first source that answers wins.

That is why `api.lab.local` works on VM1: we added `192.168.72.20 api.lab.local` to VM1's `/etc/hosts`, and it is found at the `files` step before DNS is ever asked.

With a DNS server, `api.lab.local` would be one A record on the DNS server instead of a line in every machine's `/etc/hosts`. Changing VM2's address would then mean editing one record instead of every client. Machines would need to know the DNS server (through netplan or DHCP). Because `files` comes first, any `/etc/hosts` entry would still override DNS.

**Q3. What is the difference between listening on 127.0.0.1, 0.0.0.0 and a specific IP? Which did you choose for the backend and the database, and why?**

The listening address decides which network interfaces a service accepts connections on.

- **127.0.0.1 (loopback):** only programs on the same machine can connect. Packets from other machines never reach it.
- **0.0.0.0 (all interfaces):** the service accepts connections on every interface the machine has. On our VMs that means the NAT adapter, the host-only adapter and loopback.
- **A specific IP (for example 192.168.72.20):** the service accepts connections only on the interface that has that address.

Our choices:

- **Backend (gunicorn): 192.168.72.20:8000.** Nginx on VM1 has to reach the backend over the lab network, so loopback would not work. Binding to 0.0.0.0 would also expose the API on the NAT adapter, which is only meant for apt installs. Binding to the host-only address means the backend is reachable only from the lab network.
- **PostgreSQL: 127.0.0.1:5432** (`listen_addresses = 'localhost'`). The only program that needs the database is the backend, and it runs on the same VM. `pg_hba.conf` also allows the app user only from 127.0.0.1/32 with scram-sha-256. So nobody on the network, not even VM1, can connect to the database directly. Every access has to go through the API, which checks authentication, roles and input.

`sudo ss -tulnp` on VM2 confirms this: gunicorn listens on 192.168.72.20:8000 and PostgreSQL on 127.0.0.1:5432.

**Q4. Through Nginx, the backend sees 192.168.72.10 as the client instead of your laptop. Why, and which header carries the real client IP?**

Nginx is a reverse proxy, so one browser request becomes two separate TCP connections:

1. Laptop (192.168.72.1) to Nginx on VM1 (192.168.72.10:80).
2. Nginx on VM1 (192.168.72.10) to the backend on VM2 (192.168.72.20:8000).

The backend only takes part in the second connection. In that connection the source IP is VM1's address, so `request.client.host` is 192.168.72.10 and the backend log shows VM1 as the client. The laptop's address exists only in the first connection, which ends at Nginx.

To pass the real client on, Nginx adds HTTP headers to the request it forwards:

- **X-Real-IP:** set to `$remote_addr`, the IP of whoever connected to Nginx. That is the laptop, 192.168.72.1.
- **X-Forwarded-For:** a list of every address the request has passed through. Each proxy appends the address it received the request from.

Our `/api/v1/whoami` endpoint returns both values. Called through VM1, it shows `client_ip` as 192.168.72.10 and `x_real_ip` as 192.168.72.1. The backend should only trust these headers when they come from its own proxy, because any client can send fake headers directly.

**Q5. Why does the browser never talk to VM2 directly?**

- **Same origin:** the page and the API both come from `http://192.168.72.10`. That means no CORS setup is needed, and the HttpOnly login cookie is sent automatically with every `/api` request.
- **Relative URLs:** the frontend calls `/api/v1/...` and never needs to know VM2's address. In development Vite forwards `/api`; on the VMs Nginx does. The same build works in both places.
- **Smaller attack surface:** only Nginx on port 80 is the public entry point. VM2's backend and database stay behind it, and the database is not reachable from the network at all.
- **One place for security:** because all traffic goes through Nginx, Phase 3 can add HTTPS, rate limiting and firewall rules there without changing the backend or the frontend.