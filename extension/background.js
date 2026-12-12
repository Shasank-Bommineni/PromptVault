const API_BASE = 'http://127.0.0.1:8000/api'

async function getSessionId() {
  const { pvSessionId } = await chrome.storage.session.get('pvSessionId')
  if (pvSessionId) return pvSessionId
  const created = crypto.randomUUID().replace(/-/g, '')
  await chrome.storage.session.set({ pvSessionId: created })
  return created
}

async function getSettings() {
  const { mode = 'developer', maskingMode = 'SHADOW_TWIN' } =
    await chrome.storage.local.get(['mode', 'maskingMode'])
  return { mode, maskingMode }
}

async function callApi(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  }
  if (body !== null) {
    opts.body = JSON.stringify(body)
  }
  const res = await fetch(`${API_BASE}${path}`, opts)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`)
  }
  return data
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  ;(async () => {
    try {
      if (msg.type === 'STATUS') {
        const sessionId = await getSessionId()
        const settings = await getSettings()
        const health = await callApi('/health')
        const stats = await callApi(`/vault/stats?session_id=${encodeURIComponent(sessionId)}`)
        sendResponse({ ok: true, health, stats, settings, sessionId })
        return
      }

      if (msg.type === 'SET_SETTINGS') {
        await chrome.storage.local.set({
          mode: msg.mode,
          maskingMode: msg.maskingMode
        })
        sendResponse({ ok: true })
        return
      }

      if (msg.type === 'MASK') {
        const sessionId = await getSessionId()
        const { mode, maskingMode } = await getSettings()
        const data = await callApi('/sanitize', 'POST', {
          text: msg.text,
          mode,
          masking_mode: maskingMode,
          instruction: '',
          session_id: sessionId,
          store_vault: true
        })
        sendResponse({ ok: true, data })
        return
      }

      if (msg.type === 'REHYDRATE') {
        const sessionId = await getSessionId()
        const data = await callApi('/rehydrate', 'POST', {
          text: msg.text,
          session_id: sessionId
        })
        sendResponse({ ok: true, data })
        return
      }

      if (msg.type === 'PURGE') {
        const sessionId = await getSessionId()
        const data = await callApi('/vault/purge', 'POST', {
          session_id: sessionId
        })
        sendResponse({ ok: true, data })
        return
      }

      sendResponse({ ok: false, error: 'Unknown action' })
    } catch (err) {
      sendResponse({
        ok: false,
        error: err?.message || 'PromptVault backend unreachable (127.0.0.1:8000)'
      })
    }
  })()
  return true
})
