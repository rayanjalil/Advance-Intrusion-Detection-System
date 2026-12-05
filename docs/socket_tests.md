# Socket tests

| Test | Server binds to | Client connects to | Client runs on | Expected | Actual output |
|---|---|---|---|---|---|
| 1 | 127.0.0.1 | 127.0.0.1 | Same PC | Connected, LOCAL, client IP 127.0.0.1 | |
| 2 | 127.0.0.1 | Server's LAN IP | Partner's PC | Connection refused | |
| 3 | 0.0.0.0 | Server's LAN IP | Same PC | Connected, LOCAL, client IP = own LAN IP | |
| 4 | 0.0.0.0 | Server's LAN IP | Partner's PC | Connected, REMOTE, client IP = partner's IP | |