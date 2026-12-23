const BASE = '/api/v1'

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details || []
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const options = { method, headers: {}, credentials: 'same-origin' }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(BASE + path, options)
  } catch {
    throw new ApiError(0, 'Cannot reach the server')
  }

  let payload = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok || !payload || payload.success === false) {
    const err = payload && payload.error ? payload.error : null
    throw new ApiError(
      response.status,
      err && err.message ? err.message : response.status >= 502 ? 'The backend is not reachable. Start it on port 8000 and try again' : 'Request failed',
      err ? err.details : null
    )
  }

  return payload.data
}

export function errorText(e) {
  if (e instanceof ApiError && Array.isArray(e.details) && e.details.length) {
    return e.details
      .map((d) => (d.field ? `${d.field}: ${d.message}` : d.message))
      .join(' | ')
  }
  return (e && e.message) || 'Something went wrong'
}
