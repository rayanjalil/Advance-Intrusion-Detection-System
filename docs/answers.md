# Answers

**Q1. What is a socket? Which 4 values identify one TCP connection?**
A socket is one end of a network connection: an IP address plus a port. One TCP connection is identified by four values: client IP, client port, server IP and server port.

**Q2. What is the difference between a listening socket and a connected socket?**
A listening socket is bound to a port and only waits for new connections (listen and accept). It never carries data. When accept() returns, it gives a new connected socket that is dedicated to one client, and recv() and send() happen on that one. The listening socket keeps waiting for the next client.

**Q3. Tests 1 and 3 both run on the same PC. Why does the server see 127.0.0.1 in one and the LAN IP in the other?**
In test 1 the client connects to 127.0.0.1, the loopback address, so the operating system uses 127.0.0.1 as the source address. In test 3 the client connects to the PC's LAN IP, so the operating system sends from that same LAN address, and the server sees its own LAN IP as the client IP. Both are on the same machine, so both are classified LOCAL.

**Q4. Why was test 2 refused? What does binding to 127.0.0.1 vs 0.0.0.0 mean?**
In test 2 the server was bound only to 127.0.0.1, which exists only on the loopback interface. A connection to the LAN IP arrives on the Wi-Fi interface, where nothing is listening, so the operating system refuses it. Binding to 127.0.0.1 accepts only connections from the same PC. Binding to 0.0.0.0 listens on every network interface, so other PCs can connect.

**Q5. Why should the database accept connections only from 127.0.0.1?**
Only the backend, running on the same machine, needs the database. Restricting it to 127.0.0.1 means nobody on the network can reach it to guess passwords or exploit it. All outside access has to go through the backend API, which checks authentication, roles and input.