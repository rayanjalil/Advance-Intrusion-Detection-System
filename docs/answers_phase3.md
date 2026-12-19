# Phase 3 Answers

Lab network: `192.168.72.0/24` (XX = 72).
Docker VM `BSCS25072-docker` = 192.168.72.30 (NAT adapter for pulling images). The app runs as three containers on a user-defined bridge network `lab-net`: `web` (nginx:stable, publishes 443), `api` (FastAPI on gunicorn, port 8000, not published) and `db` (postgres:16, port 5432, not published). The two-VM deployment keeps VM1 `BSCS25072-web` = 192.168.72.10 and VM2 `BSCS25072-api` = 192.168.72.20.

## Security

**Q1. Which TLS version and cipher suite were negotiated? Give the certificate's subject, issuer and validity period.**

The handshake negotiates **TLS 1.3** and a cipher suite of **TLS_AES_256_GCM_SHA384**. Both 1.2 and 1.3 are enabled (`ssl_protocols TLSv1.2 TLSv1.3;`), and the client and server agree on the highest both support, which is 1.3.

Because the certificate is self-signed, its subject and issuer are the same:

- **Subject:** `CN = bscs25072-docker` (SAN: `DNS:bscs25072-docker, IP:192.168.72.30`)
- **Issuer:** `CN = bscs25072-docker` (identical, since no CA signed it)
- **Validity:** 365 days — notBefore 19 Dec 2026 20:25:16 GMT, notAfter 19 Dec 2027 20:25:16 GMT

These were confirmed on the deployment with `openssl s_client -connect 192.168.72.30:443` (`Protocol: TLSv1.3`, `Cipher is TLS_AES_256_GCM_SHA384`) and `openssl x509 -noout -subject -issuer -dates`.

**Q2. Why does the browser warn about a self-signed certificate? What does a Certificate Authority add?**

The browser warns because the certificate is not signed by any Certificate Authority in its trust store. There is no chain of trust back to a root the browser already trusts, so the browser can confirm that the connection is encrypted but cannot verify who it is talking to. A self-signed certificate only vouches for itself.

A Certificate Authority adds a trusted third party that verifies you control the host or domain before it signs your certificate. Any client that already trusts the CA then trusts your certificate automatically, with no manual exception. A CA provides identity and authentication, not stronger encryption.

**Q3. The VM1-to-VM2 hop is plain HTTP. What can an attacker on that network see or change? Why does the Secure cookie flag still work, and how would you protect that hop?**

On that hop the traffic is unencrypted, so an attacker on the private network who can sniff or sit in the middle can read the login credentials in the POST body, the JWT cookie and all API data, and can modify requests and responses.

The Secure cookie flag still works because TLS terminates at Nginx on VM1. The browser-to-VM1 leg is HTTPS, and the Secure flag only controls that the browser sends the cookie over HTTPS to VM1. The browser never sees the internal VM1-to-VM2 hop, so the cookie is protected between the browser and VM1, even though it travels in cleartext between VM1 and VM2.

To protect the hop, put TLS on the VM1-to-VM2 connection (an `https` `proxy_pass` with a certificate on VM2, verified with `proxy_ssl_verify` and `tcpdump` on VM2 to prove it is encrypted), or encrypt the link itself with IPsec or WireGuard between the two VMs.

**Q4. Port 80: did you redirect or close it, and why?**

On the Docker deployment only port 443 is published, so port 80 is effectively closed: the smallest attack surface, with HTTPS as the only entry point. A plain `http://` request simply fails because nothing is listening on 80 from outside.

On VM1 we redirect port 80 to HTTPS with a 301, so anyone who types `http://` is sent to the HTTPS site automatically and no one lands on a dead port. The trade-off is usability (redirect, friendlier) against minimal surface (close, stricter); we chose the redirect on VM1 for usability and left the Docker deployment at 443 only.

**Q5. What is the difference between `ufw deny` and `ufw reject` (filtered vs closed in nmap)? Why is no rule needed for reply packets? Why does rule order matter?**

`ufw deny` silently drops the packet with no response, so nmap reports the port as **filtered** (it looks like a firewall is in the way). `ufw reject` sends back an ICMP or RST refusal, so nmap reports the port as **closed** (actively refused). `deny` is stealthier because the attacker cannot tell whether the host is even there.

No rule is needed for reply packets because UFW is stateful: it uses connection tracking (conntrack) and automatically allows return traffic for connections it already permitted. You only write rules for new inbound connections; the replies to allowed traffic are let through on their own.

Rule order matters because rules are evaluated top to bottom and the first match wins. A broad `deny` placed before a specific `allow` would block the very traffic the `allow` was meant to permit. This is why the SSH `allow` rule must be added before `ufw enable` and before any default deny, or the session is cut.

**Q6. Why does the database port show closed before UFW and filtered after?**

Before UFW there is no firewall, so a packet sent to 5432 reaches VM2. But PostgreSQL listens only on `127.0.0.1`, so the host replies with a TCP RST (connection refused). nmap takes that refusal as **closed**: the port was reached, but nothing is accepting there.

After UFW with default deny incoming and no rule for 5432, the firewall drops the packet silently and sends no reply at all. nmap takes the silence as **filtered**. In short, closed means the packet reached the host and was refused, filtered means the firewall swallowed it.

**Q7. Why keep both the 127.0.0.1 binding and no firewall rule for the database? Which principle is this?**

This is defense in depth, together with least privilege. Two independent controls guard the database. Binding PostgreSQL to `127.0.0.1` means it will not accept a connection on any other interface even if the firewall is flushed or misconfigured. Having no UFW allow rule for 5432 under default deny means the firewall also blocks it.

Either control alone would protect the database, but keeping both means a single failure, such as the firewall being cleared or the database accidentally rebinding to `0.0.0.0`, still does not expose it. No single mistake is enough to reach the data.

## Docker

**Q8. Why can containers reach each other by name on a user-defined network, but not on the default bridge?**

A user-defined bridge network such as `lab-net` runs Docker's embedded DNS server, which resolves container and service names (`api`, `db`) to their current container IP addresses automatically. The default bridge (`docker0`) does not provide DNS-based service discovery; on it you would need the deprecated `--link` option or hard-coded IPs.

That is why `web` can reach `http://api:8000` and the backend can reach `db:5432` by name on `lab-net`. `docker exec <web> getent hosts api` and `... getent hosts db` confirm the names resolve to the containers' bridge addresses.

**Q9. What does NAT (port publishing) do to a packet arriving on port 443 of the host?**

Publishing `443:443` installs a DNAT (destination NAT) rule in iptables, in the `DOCKER` chain. A packet arriving at the host's port 443 has its destination rewritten from the host address and port 443 to the `web` container's internal bridge IP and port 443, then it is forwarded into the container. On the way back, connection tracking and SNAT rewrite the reply so it appears to come from the host's port 443.

So the host acts as a NAT gateway: an external request to `host:443` is translated and forwarded to `web:443` inside `lab-net`, while the backend and database ports are never published and so are unreachable from outside. `sudo iptables -t nat -L -n -v` shows the DNAT rule for 443 in the `DOCKER` chain.