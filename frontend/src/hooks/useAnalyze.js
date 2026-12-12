import { useCallback, useEffect, useRef, useState } from 'react'
import {
  analyze as apiAnalyze,
  getAudit as apiGetAudit,
  getHealth as apiGetHealth,
  getSamples as apiGetSamples,
  getVaultStats as apiGetVaultStats,
  purgeVault as apiPurgeVault,
  sanitize as apiSanitize
} from '../lib/api.js'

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
    async ({ targetText, targetMode, targetInstruction, targetMaskingMode }) => {
      if (!targetText || !targetText.trim()) {
        setSanitizeResult(null)
        return null
      }
      setSanitizing(true)
      setError(null)
      try {
        const res = await apiSanitize({
          text: targetText,
          mode: targetMode,
          instruction: targetInstruction,
          masking_mode: targetMaskingMode
        })
        setSanitizeResult(res)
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
      return undefined
    }
    const timer = setTimeout(() => {
      executeSanitize({
        targetText: text,
        targetMode: mode,
        targetInstruction: instruction,
        targetMaskingMode: maskingMode
      })
    }, 400)
    return () => clearTimeout(timer)
  }, [text, instruction, mode, maskingMode, executeSanitize])

  const runSanitize = useCallback(() => {
    return executeSanitize({
      targetText: text,
      targetMode: mode,
      targetInstruction: instruction,
      targetMaskingMode: maskingMode
    })
  }, [executeSanitize, text, mode, instruction, maskingMode])

  const loadSample = useCallback(
    async (sampleId) => {
      const sample = samples.find((s) => s.id === sampleId)
      if (!sample) return
      skipNextDebounceRef.current = true
      setText(sample.text)
      setMode(sample.mode)
      setAnalyzeResult(null)
      await executeSanitize({
        targetText: sample.text,
        targetMode: sample.mode,
        targetInstruction: instruction,
        targetMaskingMode: maskingMode
      })
    },
    [samples, instruction, maskingMode, executeSanitize]
  )

  const setModeAndResanitize = useCallback(
    async (newMode) => {
      skipNextDebounceRef.current = true
      setMode(newMode)
      if (text.trim()) {
        await executeSanitize({
          targetText: text,
          targetMode: newMode,
          targetInstruction: instruction,
          targetMaskingMode: maskingMode
        })
      }
    },
    [text, instruction, maskingMode, executeSanitize]
  )

  const setMaskingModeAndResanitize = useCallback(
    async (newMaskingMode) => {
      skipNextDebounceRef.current = true
      setMaskingMode(newMaskingMode)
      if (text.trim()) {
        await executeSanitize({
          targetText: text,
          targetMode: mode,
          targetInstruction: instruction,
          targetMaskingMode: newMaskingMode
        })
      }
    },
    [text, mode, instruction, executeSanitize]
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

  const runAnalyze = useCallback(async () => {
    if (!text.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await apiAnalyze({
        text,
        mode,
        task,
        instruction,
        session_id: sessionId,
        masking_mode: maskingMode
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
      setAnalyzeResult(res)
      await Promise.all([refreshVaultStats(), refreshAudit(), apiGetHealth().then(setHealth).catch(() => {})])
      addToast('Response restored locally · 0 real bytes leaked', 'success')
    } catch (err) {
      setError(err)
      if (err?.code === 'NETWORK_ERROR') {
        setBackendOffline(true)
      }
      addToast(err?.message || 'Analyze request failed', 'error')
    } finally {
      setLoading(false)
    }
  }, [text, mode, task, instruction, sessionId, maskingMode, refreshVaultStats, refreshAudit, addToast])

  const purge = useCallback(async () => {
    try {
      const res = await apiPurgeVault(sessionId)
      setVaultStats({ entries: 0, age_seconds: 0, ttl_remaining: 0 })
      await Promise.all([refreshAudit(), apiGetHealth().then(setHealth).catch(() => {})])
      addToast(`Vault purged · ${res.purged} placeholders destroyed`, 'warn')
    } catch (err) {
      addToast(err?.message || 'Failed to purge vault', 'error')
    }
  }, [sessionId, refreshAudit, addToast])

  const clearInput = useCallback(() => {
    skipNextDebounceRef.current = true
    setText('')
    setInstruction('')
    setSanitizeResult(null)
    setAnalyzeResult(null)
    setError(null)
  }, [])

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
