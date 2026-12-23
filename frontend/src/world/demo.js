// DEMONSTRATION DATA for the cinematic story only. Nothing here is presented as
// a real reading: the live figures come from the backend in CommandCenter.vue.
export const ATTACKER = '192.168.1.105'
export const TARGET = '10.0.0.20'
export const SOURCES = [
  { ip: '10.0.0.31', proto: 'TCP', port: 443, rate: 4 },
  { ip: '10.0.0.44', proto: 'UDP', port: 53, rate: 6 },
  { ip: '172.16.4.12', proto: 'TCP', port: 8000, rate: 3 },
  { ip: ATTACKER, proto: 'TCP', port: 22, rate: 25, hostile: true },
  { ip: '10.0.0.57', proto: 'UDP', port: 123, rate: 2 },
  { ip: '172.16.4.80', proto: 'TCP', port: 443, rate: 5 }
]
export const REPUTATION = [
  ['192.168.1.105', 94, 'Brute force'], ['203.0.113.77', 81, 'Malicious IP'], ['198.51.100.23', 66, 'Port scan'],
  ['203.0.113.140', 58, 'Port scan'], ['198.51.100.9', 41, 'Suspicious traffic'], ['192.0.2.61', 27, 'Suspicious traffic']
]
export const CATEGORIES = [['Brute force', 38], ['Port scan', 27], ['Malicious IP', 21], ['Suspicious traffic', 14]]
