const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

async function request(path, { method = 'GET', body } = {}) {
  const options = { method, headers: { Accept: 'application/json' } }
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}`, options)
  } catch {
    const error = new Error(
      'Cannot reach the SUTRA backend. Check the API address and connection.',
    )
    error.code = 'BACKEND_UNREACHABLE'
    throw error
  }

  const payload = await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      payload?.error?.message || `Request failed with status ${response.status}`
    const error = new Error(message)
    error.code = payload?.error?.code || (path === '/health' && payload?.database?.status === 'disconnected' ? 'DATABASE_DISCONNECTED' : undefined)
    error.status = response.status
    error.details = payload?.error?.details
    throw error
  }

  return payload
}

export function apiGet(path) {
  return request(path)
}

export function apiPost(path, body) {
  return request(path, { method: 'POST', body })
}

export function apiPatch(path, body) {
  return request(path, { method: 'PATCH', body })
}

export async function apiList(path) {
  const separator = path.includes('?') ? '&' : '?'
  const rows = []
  for (let page = 1; ; page++) {
    const result = await apiGet(path + separator + 'limit=50&page=' + page)
    rows.push(...result.data)
    if (page >= (result.pagination?.totalPages || 1)) return rows
  }
}
