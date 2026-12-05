import socket
import sys


def run_client():
    if len(sys.argv) < 2:
        print("Usage: python3 client.py <server_ip> [port] [message]")
        sys.exit(1)

    server_ip = sys.argv[1]
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 9000
    message = sys.argv[3] if len(sys.argv) > 3 else "Hello from client"

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as client_socket:
        client_socket.settimeout(5)
        try:
            client_socket.connect((server_ip, port))
            local_ip, local_port = client_socket.getsockname()
            print(f"Connected: {local_ip}:{local_port} -> {server_ip}:{port}")
            client_socket.sendall(message.encode("utf-8"))
            reply = client_socket.recv(1024).decode("utf-8")
            print(f"Server replied: {reply}")
        except ConnectionRefusedError:
            print(f"Connection refused by {server_ip}:{port}")
        except OSError as exc:
            print(f"Connection failed: {exc}")


if __name__ == "__main__":
    run_client()