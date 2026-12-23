// SIMULATED data. Used for the signed-out preview and for the two live panels
// the backend has no endpoint for yet. Every panel that shows it is labelled.
const DAY = 86400000
const pick = [
  ['Repeated failed SSH logins', 'brute_force', 'high', '192.168.1.105', 0], ['Known malicious host contacted', 'malicious_ip', 'critical', '203.0.113.77', 0.4], ['Sequential port probe', 'port_scan', 'medium', '198.51.100.23', 1.2],
  ['Unusual outbound volume', 'suspicious_traffic', 'low', '10.0.0.57', 2.1], ['Admin panel login attempts', 'brute_force', 'critical', '192.168.1.105', 2.6], ['Scan of database ports', 'port_scan', 'high', '203.0.113.140', 4.3],
  ['DNS queries to unknown resolver', 'suspicious_traffic', 'medium', '10.0.0.44', 5.2], ['Password spraying', 'brute_force', 'high', '198.51.100.9', 5.5], ['Beaconing to flagged address', 'malicious_ip', 'high', '203.0.113.77', 7.8], ['UDP sweep', 'port_scan', 'low', '192.0.2.61', 9.1], ['Repeated failed logins', 'brute_force', 'medium', '192.168.1.105', 10.6], ['Traffic outside working hours', 'suspicious_traffic', 'low', '172.16.4.12', 12.2]
]
export const demoRecords = () => pick.map(([title, category, severity, source_ip, ago], i) => ({ id: 112 - i, title, category, severity, source_ip, description: 'Simulated incident for the preview.', created_at: new Date(Date.now() - ago * DAY - 3e6).toISOString() })).reverse()

const hosts = ['10.0.0.31', '10.0.0.44', '172.16.4.12', '10.0.0.57', '172.16.4.80', '10.0.0.18', '172.16.4.33']
const ports = [443, 53, 8000, 22, 123, 80]
let n = 0
export function nextConnections() {
  n++
  return Array.from({ length: 6 }, (_, i) => { const k = (n + i * 3) % 7, p = ports[(n * 2 + i) % 6]; return { key: i, src: hosts[(k + i) % 7], port: p, proto: p === 53 || p === 123 ? 'UDP' : 'TCP', rate: 2 + ((n * 5 + i * 7) % 18) } })
}
export const demoBlocked = [{ ip: '192.168.1.105', why: 'Brute force' }, { ip: '203.0.113.77', why: 'Malicious IP' }, { ip: '198.51.100.23', why: 'Port scan' }]
