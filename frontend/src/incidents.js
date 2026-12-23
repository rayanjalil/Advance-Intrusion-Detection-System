// Shared helpers for incident records returned by /api/v1/records.
export const SEVERITIES = ['critical', 'high', 'medium', 'low']
export const CATEGORIES = { brute_force: 'Brute force', port_scan: 'Port scan', malicious_ip: 'Malicious IP', suspicious_traffic: 'Suspicious traffic' }
export const RANK = { low: 1, medium: 2, high: 3, critical: 4 }

// The API sends UTC timestamps without an offset; without the Z a browser
// would read them as local time.
export const toDate = (iso) => new Date(/([zZ]|[+-]\d\d:?\d\d)$/.test(iso) ? iso : iso + 'Z')
export const when = (iso) => toDate(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

// Plain-language report, assembled only from what the record contains.
export function buildReport(r, all) {
  const same = all.filter((x) => x.source_ip === r.source_ip && x.id !== r.id)
  const advice = {
    brute_force: 'Lock or rate limit the targeted accounts and review recent successful logins from this address.',
    port_scan: 'Check which services answered and close the ports that do not need to be reachable.',
    malicious_ip: 'Block the address at the firewall and search earlier logs for contact with it.',
    suspicious_traffic: 'Compare the traffic with the normal baseline for this host and capture a sample for analysis.'
  }[r.category]
  return [
    `Incident ${r.id}: ${r.title}`, '',
    `Reported: ${when(r.created_at)}`, `Source address: ${r.source_ip}`, `Category: ${CATEGORIES[r.category]}`, `Severity: ${r.severity}`, '',
    r.description ? `What was reported: ${r.description}` : 'No description was recorded.', '',
    same.length ? `This address appears in ${same.length} other ${same.length === 1 ? 'incident' : 'incidents'} (${same.map((x) => '#' + x.id).join(', ')}).` : 'This is the only incident on record from this address.', '',
    `Suggested next step: ${advice}`
  ].join('\n')
}
