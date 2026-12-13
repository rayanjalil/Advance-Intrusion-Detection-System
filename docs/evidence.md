# Evidence

## Connections (lsof, macOS equivalent of ss -tnp)

Socket server with a client connected (both ends 127.0.0.1): ![](screenshots/test3.png)

Backend to database connection, both ends 127.0.0.1: ![](screenshots/backend_db_connection.png)

## whoami

From my Mac (local): ![](screenshots/test10.png)

From the phone (remote, client_ip 192.168.1.42): ![](screenshots/test7.jpeg)

## Database link

Health with database true, then false after stopping PostgreSQL, then true again: ![](screenshots/test1.png)

Health from the phone, database true: ![](screenshots/test5.jpeg)

Port 5432 works on 127.0.0.1 and is refused on the LAN IP 192.168.1.8: ![](screenshots/test10.png)

## REST API

Status codes: register 201, duplicate 400, short password 400, wrong password 401, no cookie 401, unknown route 404: ![](screenshots/status_codes_and_jwt.png)

Admin route: 403 for a normal user, 401 when logged out, 200 for an admin: ![](screenshots/records_admin_password.png)

## JWT

Login response header showing the cookie flags HttpOnly, SameSite=strict and Max-Age=1800: ![](screenshots/login_cookie.png)

Decoded token header {alg: HS256, typ: JWT} and claims {sub, email, role, iat, exp}: ![](screenshots/status_codes_and_jwt.png)

A signed JWT is not encrypted. The header and payload are only base64url encoded, so anyone who gets the token can read them. The signature, made with HS256 and the secret key, only proves the token was not changed. Nobody can edit the claims, for example the role, without the secret, but sensitive data must never be put inside a token.

## Encryption

The users table stores a bcrypt hash of the password, and the records table stores the phone number as Fernet text starting with gAAAA, while the API returns the decrypted phone number: ![](screenshots/records_admin_password.png)
## Backend logs

Uvicorn log lines showing the same status codes (200, 201, 400, 401, 403, 404): ![](screenshots/backend_logs.png)
## successfull deployment of project over the two vms

ports on vm1 listening successfully up and listening: ![](screenshots/socket_listening_ports_on_vm2.png)


successfull connection of vm on the sockets: ![](screenshots/port_listen_successfully.png)


netid showing the Transport layer protocols and the state they are using on the their respective local addresses along with their ports:![](screenshots/socket_listening_ports_on_vm2.png) 


the successfull activation of api file i created on vm2 : ![](screenshots/active_running_of_api_file_on_vm2.png)

vm1 connection of the nginx file and its successfull activation of it: ![](screenshots/vm1_connected.png)

vm1 and vm2 succesfully interacting with one another and showing the backend being deployed using vm1 and using the address 192.168.72.10 and successfull login of the user using vm2 under the 192.168.72.20 ip address:  ![](screenshots/vm1_vm2_running_on_ports.png)


the below ss shows the successful status of me after repatedly refreshing the site and not losing the data and the website not crashing: ![](screenshots/status_ok_of_me.png)

the below ss shows the database deployed on vm2 and it successfully showing the login and information of the user I registered after deploying my project on the vms and verifying the sustainibility of my project: ![](screenshots/database_of_vm2_succesfully_showing_entry.png)

