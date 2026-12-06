import socket
import sys

PORT = 9000


def classify(client_ip, server_ip):
    if client_ip.startswith("127.") or client_ip == "::1" or client_ip == server_ip:
        return "LOCAL"
    return "REMOTE"


def run_server():
    bind_ip = sys.argv[1] if len(sys.argv) > 1 else "0.0.0.0"

    server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)

    try:
        server_socket.bind((bind_ip, PORT))
        server_socket.listen(5)
    except OSError as exc:
        print(f"Failed to bind {bind_ip}:{PORT}: {exc}")
        sys.exit(1)

    print(f"Server listening on {bind_ip}:{PORT}")

    try:
        while True:
            client_socket, client_address = server_socket.accept()
            client_ip, client_port = client_address[0], client_address[1]
            with client_socket:
                server_ip, server_port = client_socket.getsockname()[:2]
                client_socket.settimeout(30)
                try:
                    message = client_socket.recv(1024).decode("utf-8", errors="replace")
                except OSError:
                    message = ""
                verdict = classify(client_ip, server_ip)
                print(f"Connection: client {client_ip}:{client_port} -> server {server_ip}:{server_port}")
                print(f"Client IP seen: {client_ip}")
                print(f"Message: {message}")
                print(f"Reply: {verdict}")
                try:
                    client_socket.sendall(verdict.encode("utf-8"))
                except OSError as exc:
                    print(f"Could not send reply: {exc}")
    except KeyboardInterrupt:
        print("\nServer stopped")
    finally:
        server_socket.close()


if __name__ == "__main__":
    run_server()