import { useCallback, useEffect, useRef, useState } from 'react'
import {
  analyze as apiAnalyze,
  exportAudit as apiExportAudit,
  getAudit as apiGetAudit,
  getHealth as apiGetHealth,
  getSamples as apiGetSamples,
  getVaultStats as apiGetVaultStats,
  purgeVault as apiPurgeVault,
  rehydrateText as apiRehydrateText,
  runSelfTest as apiRunSelfTest,
  sanitize as apiSanitize
} from '../lib/api.js'

function serializeCustomRules(rules) {
  return (rules || []).map(({ name, pattern, category, weight }) => ({
    name,
    pattern,
    category,
    weight
  }))
}

function createSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID().replace(/-/g, '')
  }
  return `pv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function getOrCreateSessionId() {
  try {
    const existing = sessionStorage.getItem('pv_session_id')
    if (existing) return existing
    const created = createSessionId()
    sessionStorage.setItem('pv_session_id', created)
    return created
  } catch {
    return createSessionId()
  }
}

export function useAnalyze() {
  const [mode, setMode] = useState('developer')
  const [maskingMode, setMaskingMode] = useState('SHADOW_TWIN')
  const [text, setText] = useState('')
  const [instruction, setInstruction] = useState('')
  const [task, setTask] = useState('explain')
  const [samples, setSamples] = useState([])
  const [sanitizeResult, setSanitizeResult] = useState(null)
  const [sanitizeSnapshot, setSanitizeSnapshot] = useState(null)
  const [analyzeResult, setAnalyzeResult] = useState(null)
  const [viewMode, setViewMode] = useState('restored')
  const [sanitizedTab, setSanitizedTab] = useState('masked')
  const [loading, setLoading] = useState(false)
  const [sanitizing, setSanitizing] = useState(false)
  const [error, setError] = useState(null)
  const [toasts, setToasts] = useState([])
  const [sessionId] = useState(getOrCreateSessionId)
  const [health, setHealth] = useState(null)
  const [backendOffline, setBackendOffline] = useState(false)
  const [vaultStats, setVaultStats] = useState({
    entries: 0,
    age_seconds: 0,
    ttl_remaining: 0
  })
  const [auditRows, setAuditRows] = useState([])
  const [auditTotal, setAuditTotal] = useState(0)
  const [customRules, setCustomRules] = useState([])
  const [loadedFileName, setLoadedFileName] = useState('')
  const [sessionEntities, setSessionEntities] = useState([])
  const [selfTestResult, setSelfTestResult] = useState(null)
  const [selfTestLoading, setSelfTestLoading] = useState(false)
  const [analyzeRunSeq, setAnalyzeRunSeq] = useState(0)
  const [analyzeResultSeq, setAnalyzeResultSeq] = useState(0)

  const skipNextDebounceRef = useRef(false)

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const addToast = useCallback(
    (message, variant = 'success') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      setToasts((prev) => [...prev, { id, message, variant }])
      setTimeout(() => {
        dismissToast(id)
      }, 4000)
    },
    [dismissToast]
  )

  const fetchHealthAndSamples = useCallback(async () => {
    let lastErr = null
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const h = await apiGetHealth()
        setHealth(h)
        setBackendOffline(false)
        try {
          const s = await apiGetSamples()
          setSamples(Array.isArray(s) ? s : [])
        } catch {
          // Non-fatal if samples list fails temporarily
        }
        return true
      } catch (err) {
        lastErr = err
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 1000))
        }
      }
    }
    setHealth(null)
    setBackendOffline(true)
    return !lastErr
  }, [])

  useEffect(() => {
    fetchHealthAndSamples()
  }, [fetchHealthAndSamples])

  const executeSanitize = useCallback(
    async ({
      targetText,
      targetMode,
      targetInstruction,
      targetMaskingMode,
      targetCustomRules
    }) => {
      if (!targetText || !targetText.trim()) {
        setSanitizeResult(null)
        setSanitizeSnapshot(null)
        return null
      }
      setSanitizing(true)
      setError(null)
      try {
        const res = await apiSanitize({
          text: targetText,
          mode: targetMode,
          instruction: targetInstruction,
          masking_mode: targetMaskingMode,
          custom_rules: serializeCustomRules(targetCustomRules)
        })
        setSanitizeResult(res)
        setSanitizeSnapshot({ text: targetText, instruction: targetInstruction })
        setBackendOffline(false)
        return res
      } catch (err) {
        setError(err)
        if (err?.code === 'NETWORK_ERROR') {
          setBackendOffline(true)
        }
        addToast(err?.message || 'Sanitization failed', 'error')
        return null
      } finally {
        setSanitizing(false)
      }
    },
    [addToast]
  )

  useEffect(() => {
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false
      return undefined
    }
    if (!text.trim()) {
      setSanitizeResult(null)
      setSanitizeSnapshot(null)
      return undefined
    }
    const timer = setTimeout(() => {
      executeSanitize({
        targetText: text,
        targetMode: mode,
        targetInstruction: instruction,
        targetMaskingMode: maskingMode,
        targetCustomRules: customRules
      })
    }, 250)
    return () => clearTimeout(timer)
  }, [text, instruction, mode, maskingMode, customRules, executeSanitize])

  const runSanitize = useCallback(() => {
    return executeSanitize({
      targetText: text,
      targetMode: mode,
      targetInstruction: instruction,
      targetMaskingMode: maskingMode,
      targetCustomRules: customRules
    })
  }, [executeSanitize, text, mode, instruction, maskingMode, customRules])

  const loadSample = useCallback(
    async (sampleId) => {
      const sample = samples.find((s) => s.id === sampleId)
      if (!sample) return
      skipNextDebounceRef.current = true
      setLoadedFileName('')
      setText(sample.text)
      setMode(sample.mode)
      setAnalyzeResult(null)
      await executeSanitize({
        targetText: sample.text,
        targetMode: sample.mode,
        targetInstruction: instruction,
        targetMaskingMode: maskingMode,
        targetCustomRules: customRules
      })
    },
    [samples, instruction, maskingMode, customRules, executeSanitize]
  )

  const setModeAndResanitize = useCallback(
    async (newMode) => {
      const hasText = Boolean(text.trim())
      if (hasText) {
        skipNextDebounceRef.current = true
      }
      setMode(newMode)
      if (hasText) {
        await executeSanitize({
          targetText: text,
          targetMode: newMode,
          targetInstruction: instruction,
          targetMaskingMode: maskingMode,
          targetCustomRules: customRules
        })
      }
    },
    [text, instruction, maskingMode, customRules, executeSanitize]
  )

  const setMaskingModeAndResanitize = useCallback(
    async (newMaskingMode) => {
      const hasText = Boolean(text.trim())
      if (hasText) {
        skipNextDebounceRef.current = true
      }
      setMaskingMode(newMaskingMode)
      if (hasText) {
        await executeSanitize({
          targetText: text,
          targetMode: mode,
          targetInstruction: instruction,
          targetMaskingMode: newMaskingMode,
          targetCustomRules: customRules
        })
      }
    },
    [text, mode, instruction, customRules, executeSanitize]
  )

  const addCustomRule = useCallback(
    async (rule) => {
      const normalized = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: String(rule?.name || '').trim().toUpperCase(),
        pattern: String(rule?.pattern || ''),
        category: rule?.category || 'secret',
        weight: Number(rule?.weight ?? 25)
      }
      const nextRules = [...customRules, normalized]
      const hasText = Boolean(text.trim())
      if (hasText) {
        skipNextDebounceRef.current = true
      }
      setCustomRules(nextRules)
      if (hasText) {
        await executeSanitize({
          targetText: text,
          targetMode: mode,
          targetInstruction: instruction,
          targetMaskingMode: maskingMode,
          targetCustomRules: nextRules
        })
      }
      return normalized
    },
    [customRules, text, mode, instruction, maskingMode, executeSanitize]
  )

  const removeCustomRule = useCallback(
    async (id) => {
      const nextRules = customRules.filter((r) => r.id !== id)
      const hasText = Boolean(text.trim())
      if (hasText) {
        skipNextDebounceRef.current = true
      }
      setCustomRules(nextRules)
      if (hasText) {
        await executeSanitize({
          targetText: text,
          targetMode: mode,
          targetInstruction: instruction,
          targetMaskingMode: maskingMode,
          targetCustomRules: nextRules
        })
      }
    },
    [customRules, text, mode, instruction, maskingMode, executeSanitize]
  )

  const refreshAudit = useCallback(async () => {
    try {
      const res = await apiGetAudit(50, sessionId)
      setAuditRows(res?.rows || [])
      setAuditTotal(res?.total || 0)
    } catch {
      // Keep existing rows if transient error
    }
  }, [sessionId])

  const refreshVaultStats = useCallback(async () => {
    try {
      const stats = await apiGetVaultStats(sessionId)
      setVaultStats(stats)
    } catch {
      // Ignore transient errors
    }
  }, [sessionId])

  const hasActiveVaultTtl =
    (vaultStats?.entries ?? 0) > 0 && (vaultStats?.ttl_remaining ?? 0) > 0

  useEffect(() => {
    if (!hasActiveVaultTtl) return undefined
    const timer = setInterval(() => {
      setVaultStats((prev) => {
        if (!prev || prev.entries <= 0 || prev.ttl_remaining <= 0) return prev
        return {
          ...prev,
          age_seconds: (prev.age_seconds ?? 0) + 1,
          ttl_remaining: Math.max(0, prev.ttl_remaining - 1)
        }
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [hasActiveVaultTtl])

  const triggerSelfTest = useCallback(async () => {
    setSelfTestLoading(true)
    try {
      const res = await apiRunSelfTest()
      setSelfTestResult(res)
      setBackendOffline(false)
      const allPassed = res?.passed === res?.total
      addToast(
        `Self-test: ${res.passed}/${res.total} probes passed`,
        allPassed ? 'success' : 'warn'
      )
      return res
    } catch (err) {
      if (err?.code === 'NETWORK_ERROR') {
        setBackendOffline(true)
      }
      addToast(err?.message || 'Security self-test failed', 'error')
      return null
    } finally {
      setSelfTestLoading(false)
    }
  }, [addToast])

  const downloadComplianceReport = useCallback(
    async (format = 'markdown') => {
      const fmt = format === 'json' ? 'json' : 'markdown'
      try {
        const data = await apiExportAudit(sessionId, fmt)
        setBackendOffline(false)
        const filename =
          fmt === 'markdown'
            ? 'promptvault-compliance-certificate.md'
            : 'promptvault-compliance-certificate.json'
        const content =
          fmt === 'markdown'
            ? String(data ?? '')
            : JSON.stringify(data, null, 2)
        const mimeType =
          fmt === 'markdown'
            ? 'text/markdown;charset=utf-8'
            : 'application/json;charset=utf-8'

        const blob = new Blob([content], { type: mimeType })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        document.body.appendChild(link)
        link.click()
        link.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)

        addToast(`Exported ${filename}`, 'success')
        return true
      } catch (err) {
        if (err?.code === 'NETWORK_ERROR') {
          setBackendOffline(true)
        }
        addToast(err?.message || 'Failed to export compliance report', 'error')
        return false
      }
    },
    [sessionId, addToast]
  )

  const runAnalyze = useCallback(async () => {
    if (!text.trim()) return
    setAnalyzeRunSeq((n) => n + 1)
    setLoading(true)
    setError(null)
    try {
      const res = await apiAnalyze({
        text,
        mode,
        task,
        instruction,
        session_id: sessionId,
        masking_mode: maskingMode,
        custom_rules: serializeCustomRules(customRules)
      })
      setBackendOffline(false)
      setSanitizeResult({
        request_id: res.request_id,
        mode: res.mode,
        masking_mode: res.masking_mode,
        sanitized_text: res.sanitized_text,
        outbound_payload: res.outbound_payload,
        entities: res.entities,
        risk: res.risk,
        leak_guard: res.leak_guard,
        payload_sha256: res.payload_sha256,
        warnings: res.warnings,
        shadow_twin_stats: res.shadow_twin_stats
      })
      setSanitizeSnapshot({ text, instruction })
      setAnalyzeResult(res)
      setViewMode('restored')
      setAnalyzeResultSeq((n) => n + 1)
      if (Array.isArray(res.entities) && res.entities.length > 0) {
        setSessionEntities((prev) => {
          const merged = new Map(prev.map((item) => [item.placeholder, item]))
          for (const ent of res.entities) {
            merged.set(ent.placeholder, {
              placeholder: ent.placeholder,
              entity_type: ent.entity_type
            })
          }
          return Array.from(merged.values())
        })
      }
      await Promise.all([refreshVaultStats(), refreshAudit(), apiGetHealth().then(setHealth).catch(() => {})])
      addToast('Response restored locally (0 real bytes leaked)', 'success')
    } catch (err) {
      setError(err)
      if (err?.code === 'NETWORK_ERROR') {
        setBackendOffline(true)
      }
      addToast(err?.message || 'Analyze request failed', 'error')
    } finally {
      setLoading(false)
    }
  }, [text, mode, task, instruction, sessionId, maskingMode, customRules, refreshVaultStats, refreshAudit, addToast])

  const rehydrateExternal = useCallback(
    async (externalText) => {
      if (!externalText || !externalText.trim()) return null
      try {
        const res = await apiRehydrateText({
          text: externalText,
          session_id: sessionId
        })
        setBackendOffline(false)
        const replaced = res?.rehydration?.replaced ?? 0
        addToast(
          `Restored ${replaced} values locally`,
          replaced > 0 ? 'success' : 'warn'
        )
        return {
          restored_text: res.restored_text,
          rehydration: res.rehydration
        }
      } catch (err) {
        if (err?.code === 'NETWORK_ERROR') {
          setBackendOffline(true)
        }
        addToast(err?.message || 'Re-hydration failed', 'error')
        return null
      }
    },
    [sessionId, addToast]
  )

  const clearInput = useCallback(() => {
    skipNextDebounceRef.current = true
    setText('')
    setInstruction('')
    setLoadedFileName('')
    setSanitizeResult(null)
    setSanitizeSnapshot(null)
    setAnalyzeResult(null)
    setError(null)
  }, [])

  const purge = useCallback(async () => {
    try {
      const res = await apiPurgeVault(sessionId)
      setVaultStats({ entries: 0, age_seconds: 0, ttl_remaining: 0 })
      setSessionEntities([])
      clearInput()
      await Promise.all([refreshAudit(), apiGetHealth().then(setHealth).catch(() => {})])
      addToast(`Vault purged (${res.purged} destroyed)`, 'warn')
    } catch (err) {
      addToast(err?.message || 'Failed to purge vault', 'error')
    }
  }, [sessionId, clearInput, refreshAudit, addToast])

  return {
    mode,
    maskingMode,
    text,
    setText,
    instruction,
    setInstruction,
    task,
    setTask,
    samples,
    sanitizeResult,
    sanitizeSnapshot,
    analyzeResult,
    viewMode,
    setViewMode,
    sanitizedTab,
    setSanitizedTab,
    loading,
    sanitizing,
    error,
    toasts,
    addToast,
    dismissToast,
    sessionId,
    health,
    backendOffline,
    retryHealth: fetchHealthAndSamples,
    vaultStats,
    auditRows,
    auditTotal,
    customRules,
    addCustomRule,
    removeCustomRule,
    loadedFileName,
    setLoadedFileName,
    sessionEntities,
    selfTestResult,
    selfTestLoading,
    analyzeRunSeq,
    analyzeResultSeq,
    triggerSelfTest,
    downloadComplianceReport,
    rehydrateExternal,
    loadSample,
    runSanitize,
    runAnalyze,
    purge,
    refreshAudit,
    setModeAndResanitize,
    setMaskingModeAndResanitize,
    clearInput
  }
}
