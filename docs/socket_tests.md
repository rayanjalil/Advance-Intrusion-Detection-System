# Socket tests

Setup: Mac server at 192.168.1.8 (Wi-Fi), phone at 192.168.1.42 on the same Wi-Fi acting as the partner's device.

| Test | Server binds to | Client connects to | Client runs on | Expected | Actual output |
|---|---|---|---|---|---|
| 1 | 127.0.0.1 | 127.0.0.1 | Same PC | Connected, LOCAL, client IP 127.0.0.1 | Connected 127.0.0.1:49526 -> 127.0.0.1:9000. Server replied LOCAL. Server saw client IP 127.0.0.1. |
| 2 | 127.0.0.1 | 192.168.1.8 | Phone | Connection refused | Phone browser: This site can't be reached (ERR_CONNECTION_FAILED). The server printed no new connection. |
| 3 | 0.0.0.0 | 192.168.1.8 | Same PC | Connected, LOCAL, client IP = own LAN IP | Connected 192.168.1.8:49713 -> 192.168.1.8:9000. Server replied LOCAL. |
| 4 | 0.0.0.0 | 192.168.1.8 | Phone | Connected, REMOTE, client IP = phone's IP | Server saw client IP 192.168.1.42 (client 192.168.1.42:53451 -> server 192.168.1.8:9000). Reply: REMOTE. |

## Screenshots

Test 1 server: ![](screenshots/test1.png)

Test 1 client: ![](screenshots/test2.png)

Test 1 connection shown with lsof: ![](screenshots/test3.png)

Test 2 phone: ![](screenshots/test6.jpeg)

Test 2 server: ![](screenshots/test8.png)

Test 3 client: ![](screenshots/test4.png)

Test 4 server: ![](screenshots/test9.png)