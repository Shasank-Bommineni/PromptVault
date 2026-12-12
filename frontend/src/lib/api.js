const BASE = import.meta.env.VITE_API_BASE_URL || ''

async function req(path, opts = {}) {
  const timeoutMs = path.includes('/api/analyze') ? 60000 : 10000
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers || {})
      },
      signal: controller.signal
    })

    let data = null
    try {
      data = await res.json()
    } catch {
      data = null
    }

    if (!res.ok) {
      const code = data?.error?.code || `HTTP_${res.status}`
      const message = data?.error?.message || `Request failed with status ${res.status}`
      const err = new Error(message)
      err.code = code
      throw err
    }

    return data
  } catch (err) {
    if (err?.code) throw err
    const netErr = new Error(
      err?.name === 'AbortError'
        ? 'Request timed out.'
        : 'Cannot reach PromptVault backend.'
    )
    netErr.code = 'NETWORK_ERROR'
    throw netErr
  } finally {
    clearTimeout(timer)
  }
}

export const getHealth = () => req('/api/health', { method: 'GET' })

export const getSamples = () => req('/api/samples', { method: 'GET' })

export const sanitize = (payload) =>
  req('/api/sanitize', {
    method: 'POST',
    body: JSON.stringify(payload)
  })

export const analyze = (payload) =>
  req('/api/analyze', {
    method: 'POST',
    body: JSON.stringify(payload)
  })

export const rehydrateText = (payload) =>
  req('/api/rehydrate', {
    method: 'POST',
    body: JSON.stringify(payload)
  })

export const getAudit = (limit = 50, sessionId = '') => {
  const qs = new URLSearchParams({ limit: String(limit) })
  if (sessionId) qs.set('session_id', sessionId)
  return req(`/api/audit?${qs.toString()}`, { method: 'GET' })
}

export const purgeVault = (sessionId) =>
  req('/api/vault/purge', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId })
  })

export const getVaultStats = (sessionId) => {
  const qs = new URLSearchParams({ session_id: sessionId })
  return req(`/api/vault/stats?${qs.toString()}`, { method: 'GET' })
}
