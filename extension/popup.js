const statusPill = document.getElementById('status-pill')
const vaultCount = document.getElementById('vault-count')
const modeSelect = document.getElementById('mode-select')
const maskingSelect = document.getElementById('masking-select')
const purgeBtn = document.getElementById('purge-btn')

async function refresh() {
  const resp = await chrome.runtime.sendMessage({ type: 'STATUS' })
  if (!resp?.ok) {
    statusPill.textContent = 'Offline'
    statusPill.className = 'pill err'
    return
  }
  statusPill.textContent = 'Online'
  statusPill.className = 'pill ok'
  vaultCount.textContent = String(resp.stats?.entries ?? 0)
  modeSelect.value = resp.settings?.mode || 'developer'
  maskingSelect.value = resp.settings?.maskingMode || 'SHADOW_TWIN'
}

async function saveSettings() {
  await chrome.runtime.sendMessage({
    type: 'SET_SETTINGS',
    mode: modeSelect.value,
    maskingMode: maskingSelect.value
  })
}

modeSelect.addEventListener('change', saveSettings)
maskingSelect.addEventListener('change', saveSettings)

purgeBtn.addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'PURGE' })
  await refresh()
})

refresh()
