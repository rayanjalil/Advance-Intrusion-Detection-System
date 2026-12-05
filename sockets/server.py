import socket
import sys

def run_server():
    bind_ip = sys.argv[1] if len(sys.argv) > 1 else "0.0.0.0"
    port = 9000

    server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    
    try:
        server_socket.bind((bind_ip, port))
        server_socket.listen(5)
        print(f"[*] TCP Server bound to {bind_ip}:{port} and listening...")
    except Exception as e:
        print(f"[-] Failed to bind: {e}")
        sys.exit(1)

    # Determine local LAN IP for comparison
    try:
        hostname = socket.gethostname()
        local_lan_ip = socket.gethostbyname(hostname)
    except Exception:
        local_lan_ip = "127.0.0.1"

    while True:
        try:
            client_socket, client_address = server_socket.accept()
            client_ip, client_port = client_address
            print(f"[+] Connection accepted from {client_ip}:{client_port}")

            # LOCAL = 127.0.0.1, ::1, localhost, or server's own LAN IP
            if client_ip in ("127.0.0.1", "::1", local_lan_ip):
                response = "LOCAL"
            else:
                response = "REMOTE"

            print(f"    -> Client IP seen: {client_ip} | Classified as: {response}")
            
            client_socket.sendall(response.encode("utf-8"))
            client_socket.close()
        except KeyboardInterrupt:
            print("\n[*] Shutting down server.")
            break
        except Exception as e:
            print(f"[-] Error: {e}")
            break

    server_socket.close()

if __name__ == "__main__":
    run_server()