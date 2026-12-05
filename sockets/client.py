import socket
import sys

def run_client():
    if len(sys.argv) < 2:
        print("Usage: python client.py <server_ip> [port]")
        sys.exit(1)

    server_ip = sys.argv[1]
    port = int(sys.argv[2]) if len(sys.argv) > 2 else 9000

    client_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        print(f"[*] Connecting to {server_ip}:{port}...")
        client_socket.connect((server_ip, port))
        
        message = "Hello from client!"
        client_socket.sendall(message.encode("utf-8"))

        reply = client_socket.recv(1024).decode("utf-8")
        print(f"[<] Server replied: {reply}")
    except Exception as e:
        print(f"[-] Connection failed: {e}")
    finally:
        client_socket.close()

if __name__ == "__main__":
    run_client()