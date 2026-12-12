import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ClipboardPaste,
  Eraser,
  FileText,
  Loader2,
  Plus,
  Send,
  SlidersHorizontal,
  Upload,
  X
} from 'lucide-react'
import Panel from './Panel.jsx'
import { useEntityLink } from './EntityLinkContext.jsx'
import { useReducedMotion } from '../hooks/useReducedMotion.js'
import { countLines } from '../lib/format.js'

const MAX_CHARS = 50000
const MAX_CUSTOM_RULES = 10
const MAX_PATTERN_CHARS = 200
const RULE_NAME_RE = /^[A-Z][A-Z0-9_]{1,31}$/
const ACCEPTED_FILE_EXTENSIONS =
  '.env,.py,.js,.jsx,.ts,.tsx,.json,.yaml,.yml,.txt,.log,.csv,.md,.sql,.conf,.ini,.toml'

const RULE_CATEGORIES = ['secret', 'credential', 'pii', 'network']

const PRESET_SHORT_LABELS = {
  aws_config: 'AWS + Postgres',
  patient_record: 'Patient record',
  startup_commit: 'Startup commit'
}

const TASK_OPTIONS = [
  { value: 'explain', label: 'Explain' },
  { value: 'review', label: 'Review' },
  { value: 'summarize', label: 'Summarize' },
  { value: 'fix_code', label: 'Debug' }
]

function getInputSecretSpans(text, instruction, detectedEntities, sanitizeSnapshot) {
  if (!text || !Array.isArray(detectedEntities) || detectedEntities.length === 0) {
    return []
  }
  if (!sanitizeSnapshot || sanitizeSnapshot.instruction !== instruction) {
    return []
  }
  const isExact = sanitizeSnapshot.text === text
  const isAppend = !isExact && text.startsWith(sanitizeSnapshot.text)
  if (!isExact && !isAppend) {
    return []
  }

  const trimmedInstruction = (instruction || '').trim()
  const prefixLen = trimmedInstruction ? trimmedInstruction.length + 2 : 0
  const maxEnd = isExact ? text.length : sanitizeSnapshot.text.length

  const spans = []
  for (const ent of detectedEntities) {
    if (typeof ent?.start !== 'number' || typeof ent?.end !== 'number') continue
    const start = ent.start - prefixLen
    const end = ent.end - prefixLen
    if (start >= 0 && end <= maxEnd && start < end) {
      spans.push({
        start,
        end,
        entityId: ent.placeholder,
        entityType: ent.entity_type
      })
    }
  }

  spans.sort((a, b) => a.start - b.start || a.end - b.end)
  return spans
}

function buildHighlightSegments(text, spans) {
  if (!text) return []
  if (!spans || spans.length === 0) {
    return [{ highlighted: false, value: text }]
  }

  const segments = []
  let cursor = 0
  for (const span of spans) {
    if (span.start < cursor) continue
    if (span.start > cursor) {
      segments.push({ highlighted: false, value: text.slice(cursor, span.start) })
    }
    segments.push({
      highlighted: true,
      value: text.slice(span.start, span.end),
      start: span.start,
      end: span.end,
      entityId: span.entityId,
      entityType: span.entityType
    })
    cursor = span.end
  }
  if (cursor < text.length) {
    segments.push({ highlighted: false, value: text.slice(cursor) })
  }
  return segments
}

function validateCustomRule(name, pattern, existingRules) {
  const cleanName = name.trim().toUpperCase()
  if (!RULE_NAME_RE.test(cleanName)) {
    return {
      field: 'name',
      message: 'Use 2-32 chars (A-Z, 0-9, _), starting with a letter.'
    }
  }
  if (existingRules.some((r) => r.name === cleanName)) {
    return {
      field: 'name',
      message: `CUSTOM_${cleanName} already exists.`
    }
  }
  if (existingRules.length >= MAX_CUSTOM_RULES) {
    return {
      field: 'name',
      message: `Max ${MAX_CUSTOM_RULES} custom rules.`
    }
  }
  if (!pattern || !pattern.trim()) {
    return {
      field: 'pattern',
      message: 'Pattern is required.'
    }
  }
  if (pattern.length > MAX_PATTERN_CHARS) {
    return {
      field: 'pattern',
      message: `Max ${MAX_PATTERN_CHARS} characters.`
    }
  }
  if (!/^\(\?[imsxauL]+\)/.test(pattern) && !/\(\?P</.test(pattern)) {
    try {
      const re = new RegExp(pattern)
      if (re.test('')) {
        return {
          field: 'pattern',
          message: 'Pattern cannot match empty text.'
        }
      }
    } catch {
      return {
        field: 'pattern',
        message: 'Invalid regular expression.'
      }
    }
  }
  return null
}

export default function RawInputPanel({
  text,
  onTextChange,
  task,
  onTaskChange,
  instruction,
  onInstructionChange,
  detectedEntities = [],
  sanitizeSnapshot = null,
  samples,
  onLoadSample,
  onSanitizeOnly,
  onAnalyze,
  onClear,
  onNotify,
  loading,
  sanitizing,
  customRules = [],
  onAddCustomRule,
  onRemoveCustomRule,
  loadedFileName = '',
  onLoadedFileNameChange,
  analyzeRunSeq = 0,
  stats
}) {
  const fileInputRef = useRef(null)
  const ruleNameInputRef = useRef(null)
  const rulePatternInputRef = useRef(null)
  const textareaRef = useRef(null)
  const backdropRef = useRef(null)
  const sweepBackdropRef = useRef(null)

  const [isDragging, setIsDragging] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [ruleName, setRuleName] = useState('')
  const [rulePattern, setRulePattern] = useState('')
  const [ruleCategory, setRuleCategory] = useState('secret')
  const [ruleValidation, setRuleValidation] = useState(null)
  const [hoveredInputId, setHoveredInputId] = useState(null)
  const [sweepKey, setSweepKey] = useState(0)

  const reducedMotion = useReducedMotion()

  const {
    isEntityActive,
    onEntityHover,
    onEntityMove,
    onEntityLeave,
    onEntityClick
  } = useEntityLink()

  const charCount = text.length
  const lineCount = countLines(text)
  const nearLimit = charCount > MAX_CHARS * 0.8
  const canSubmit = text.trim().length > 0 && !loading

  const secretSpans = useMemo(
    () => getInputSecretSpans(text, instruction, detectedEntities, sanitizeSnapshot),
    [text, instruction, detectedEntities, sanitizeSnapshot]
  )
  const highlightSegments = useMemo(
    () => buildHighlightSegments(text, secretSpans),
    [text, secretSpans]
  )
  const secretCount = secretSpans.length
  const matchCount = stats?.matches ?? 0
  const uniqueCount = stats?.unique ?? 0

  const syncScroll = useCallback(() => {
    if (!textareaRef.current || !backdropRef.current) return
    if (Math.abs(backdropRef.current.scrollTop - textareaRef.current.scrollTop) >= 1) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop
    }
    if (Math.abs(backdropRef.current.scrollLeft - textareaRef.current.scrollLeft) >= 1) {
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft
    }
    if (sweepBackdropRef.current) {
      sweepBackdropRef.current.scrollTop = textareaRef.current.scrollTop
      sweepBackdropRef.current.scrollLeft = textareaRef.current.scrollLeft
    }
  }, [])

  const syncScrollFromBackdrop = useCallback(() => {
    if (!textareaRef.current || !backdropRef.current) return
    if (Math.abs(textareaRef.current.scrollTop - backdropRef.current.scrollTop) >= 1) {
      textareaRef.current.scrollTop = backdropRef.current.scrollTop
    }
    if (Math.abs(textareaRef.current.scrollLeft - backdropRef.current.scrollLeft) >= 1) {
      textareaRef.current.scrollLeft = backdropRef.current.scrollLeft
    }
    if (sweepBackdropRef.current) {
      sweepBackdropRef.current.scrollTop = backdropRef.current.scrollTop
      sweepBackdropRef.current.scrollLeft = backdropRef.current.scrollLeft
    }
  }, [])

  useLayoutEffect(() => {
    syncScroll()
  }, [text, highlightSegments, sweepKey, syncScroll])

  useEffect(() => {
    if (!rulesOpen) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setRulesOpen(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [rulesOpen])

  useEffect(() => {
    if (!analyzeRunSeq || reducedMotion) {
      setSweepKey(0)
      return undefined
    }
    setSweepKey(analyzeRunSeq)
    const timer = setTimeout(() => {
      setSweepKey(0)
    }, 420)
    return () => clearTimeout(timer)
  }, [analyzeRunSeq, reducedMotion])

  const findInputEntityAtPoint = useCallback((clientX, clientY) => {
    const backdrop = backdropRef.current
    if (!backdrop) return null
    const bounds = backdrop.getBoundingClientRect()
    if (
      clientX < bounds.left ||
      clientX > bounds.right ||
      clientY < bounds.top ||
      clientY > bounds.bottom
    ) {
      return null
    }
    const marks = backdrop.querySelectorAll('mark[data-entity-id]')
    for (const mark of marks) {
      const rects = mark.getClientRects()
      for (const rect of rects) {
        if (
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom
        ) {
          return mark.getAttribute('data-entity-id')
        }
      }
    }
    return null
  }, [])

  const handleTextareaMouseMove = useCallback(
    (e) => {
      if (e.buttons === 1) return
      const foundId = findInputEntityAtPoint(e.clientX, e.clientY)
      if (foundId) {
        if (hoveredInputId !== foundId) {
          setHoveredInputId(foundId)
          onEntityHover(foundId, e.clientX, e.clientY)
        } else {
          onEntityMove(foundId, e.clientX, e.clientY)
        }
      } else if (hoveredInputId) {
        onEntityLeave(hoveredInputId)
        setHoveredInputId(null)
      }
    },
    [findInputEntityAtPoint, hoveredInputId, onEntityHover, onEntityMove, onEntityLeave]
  )

  const handleTextareaMouseLeave = useCallback(() => {
    if (hoveredInputId) {
      onEntityLeave(hoveredInputId)
      setHoveredInputId(null)
    }
  }, [hoveredInputId, onEntityLeave])

  const handleTextareaClick = useCallback(
    (e) => {
      const el = textareaRef.current
      if (el && el.selectionStart !== el.selectionEnd) return
      const foundId = findInputEntityAtPoint(e.clientX, e.clientY)
      if (foundId) {
        onEntityClick(foundId, 'panel-raw-input')
      }
    },
    [findInputEntityAtPoint, onEntityClick]
  )

  const readSelectedFile = (file) => {
    if (!file) return
    if (file.size > MAX_CHARS * 10) {
      onNotify?.(
        `File "${file.name}" exceeds ${MAX_CHARS.toLocaleString()} character limit`,
        'error'
      )
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : ''
      if (content.includes('\0')) {
        onNotify?.(`Binary file rejected (${file.name})`, 'error')
        return
      }
      if (content.length > MAX_CHARS) {
        onNotify?.(
          `File "${file.name}" exceeds ${MAX_CHARS.toLocaleString()} chars`,
          'error'
        )
        return
      }
      onTextChange(content)
      onLoadedFileNameChange?.(file.name)
      onNotify?.(`Loaded ${file.name}`, 'success')
    }
    reader.onerror = () => {
      onNotify?.('Unable to read file', 'error')
    }
    reader.readAsText(file)
  }

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0]
    if (file) {
      readSelectedFile(file)
    }
    e.target.value = ''
  }

  const hasTransferFiles = (e) =>
    Array.from(e.dataTransfer?.types || []).includes('Files')

  const handleDragEnter = (e) => {
    if (!hasTransferFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragOver = (e) => {
    if (!hasTransferFiles(e)) return
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (e) => {
    if (!hasTransferFiles(e) && !(e.dataTransfer?.files?.length > 0)) return
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) {
      readSelectedFile(file)
    }
  }

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText()
      if (clip) {
        onTextChange(clip)
        onLoadedFileNameChange?.('')
        onNotify?.('Pasted from clipboard', 'success')
      }
    } catch {
      onNotify?.('Clipboard access denied; use Ctrl+V', 'warn')
    }
  }

  const handleEditorChange = (e) => {
    const nextVal = e.target.value
    onTextChange(nextVal)
    if (!nextVal) {
      onLoadedFileNameChange?.('')
    }
  }

  const handleAddRule = async (e) => {
    e.preventDefault()
    const issue = validateCustomRule(ruleName, rulePattern, customRules)
    if (issue) {
      setRuleValidation(issue)
      if (issue.field === 'name') {
        ruleNameInputRef.current?.focus()
      } else {
        rulePatternInputRef.current?.focus()
      }
      return
    }
    setRuleValidation(null)
    await onAddCustomRule?.({
      name: ruleName.trim().toUpperCase(),
      pattern: rulePattern,
      category: ruleCategory,
      weight: 25
    })
    setRuleName('')
    setRulePattern('')
  }

  const handleFieldBlur = (field) => {
    if (field === 'name' && !ruleName.trim()) return
    if (field === 'pattern' && !rulePattern) return
    const issue = validateCustomRule(ruleName, rulePattern, customRules)
    if (issue && issue.field === field) {
      setRuleValidation(issue)
    }
  }

  return (
    <Panel
      id="panel-raw-input"
      title="Your input"
      statusText="Stays on this device"
      meta={`${charCount.toLocaleString()} chars, ${lineCount} lines`}
      badge={
        text.trim() && matchCount > 0 ? (
          <span className="font-sans text-xs font-medium text-[var(--red)] tabular-nums whitespace-nowrap">
            {`${matchCount} ${
              matchCount === 1 ? 'match' : 'matches'
            } · ${uniqueCount} unique ${
              uniqueCount === 1 ? 'secret' : 'secrets'
            }`}
          </span>
        ) : null
      }
      headerRight={
        <div className="flex items-center gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILE_EXTENSIONS}
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Upload file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload text or code file"
            aria-label="Upload text or code file"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-transparent hover:bg-raised text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handlePaste}
            title="Paste from clipboard"
            aria-label="Paste from clipboard"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-transparent hover:bg-raised text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-expanded={rulesOpen}
            aria-haspopup="dialog"
            title={`Custom rules (${customRules.length})`}
            aria-label={`Custom rules (${customRules.length})`}
            className={`w-7 h-7 inline-flex items-center justify-center rounded-md transition-colors duration-150 cursor-pointer ${
              customRules.length > 0
                ? 'bg-[var(--amber-bg)] text-[var(--amber)]'
                : 'bg-transparent hover:bg-raised text-muted hover:text-ink'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <span
              title={`${charCount.toLocaleString()} / ${MAX_CHARS.toLocaleString()} characters`}
              className={`font-mono text-xs tabular-nums whitespace-nowrap ${
                nearLimit ? 'text-accent font-semibold' : 'text-dim'
              }`}
            >
              {`${charCount.toLocaleString()} / 50k`}
            </span>
            <button
              type="button"
              onClick={onClear}
              disabled={!text && !instruction}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onSanitizeOnly}
              disabled={!text.trim() || sanitizing || loading}
              className="px-2.5 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-well text-[var(--text)] hover:bg-[var(--panel-raised)] disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              Mask only
            </button>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={!canSubmit}
              aria-busy={loading}
              title="Sanitize & ask Gemini (Ctrl/Cmd+Enter)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-[var(--amber)] text-[#0D0E10] hover:opacity-90 font-semibold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-opacity duration-150 cursor-pointer whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Sanitize &amp; ask Gemini</span>
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="shrink-0 px-4 pt-4 pb-3 border-b border-[var(--border)] space-y-2.5">
        {!text && samples.length > 0 && (
          <div
            aria-label="Sample prompts"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2"
          >
            {samples.map((s) => (
              <button
                key={s.id}
                type="button"
                title={s.subtitle}
                onClick={() => onLoadSample(s.id)}
                className="text-left p-2.5 rounded-[6px] bg-well border border-[var(--border)] hover:border-[var(--amber)]/60 hover:bg-[var(--panel-raised)] transition-colors duration-150 cursor-pointer flex flex-col gap-1"
              >
                <span className="font-sans text-xs font-semibold text-[var(--text)]">
                  {PRESET_SHORT_LABELS[s.id] || s.title}
                </span>
                <span className="font-sans text-[11px] leading-snug text-[var(--text-muted)] line-clamp-1">
                  {s.subtitle}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <div
            role="group"
            aria-label="Task"
            className="inline-flex items-center p-0.5 rounded-md bg-well border border-line"
          >
            {TASK_OPTIONS.map((opt) => {
              const active = task === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onTaskChange(opt.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-raised text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <input
            type="text"
            value={instruction}
            onChange={(e) => onInstructionChange(e.target.value)}
            placeholder="Optional: tell the model what to do"
            className="w-full bg-well border border-line rounded-md px-2.5 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)]"
          />
        </div>
      </div>

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="relative flex-1 flex flex-col min-h-0"
      >
        {loadedFileName && (
          <div className="flex items-center justify-between gap-2 mx-4 mt-3 px-2.5 py-1 rounded-md bg-well border border-line text-xs font-mono text-muted">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 shrink-0 text-accent" />
              <span className="truncate">{loadedFileName}</span>
            </span>
            <button
              type="button"
              onClick={() => onLoadedFileNameChange?.('')}
              aria-label="Clear filename"
              className="text-muted hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="pv-editor-wrap relative flex-1 flex flex-col min-h-0 overflow-hidden bg-transparent">
          <div
            ref={backdropRef}
            onScroll={syncScrollFromBackdrop}
            aria-hidden="true"
            className="input-highlight-backdrop pointer-events-none select-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words font-mono text-[var(--code-size)] leading-relaxed p-4 text-transparent bg-transparent"
          >
            {highlightSegments.map((seg, idx) =>
              seg.highlighted ? (
                <mark
                  key={`${seg.start}-${seg.end}-${idx}`}
                  data-entity-id={seg.entityId}
                  data-type={seg.entityType || 'ENTITY'}
                  data-entity-variant="red"
                  data-active={isEntityActive(seg.entityId) ? 'true' : undefined}
                  className="bg-[var(--red-bg)] text-transparent border-b border-[var(--red)] no-underline rounded-[3px] p-0 m-0"
                  style={{
                    boxDecorationBreak: 'clone',
                    WebkitBoxDecorationBreak: 'clone'
                  }}
                >
                  {seg.value}
                </mark>
              ) : (
                <React.Fragment key={idx}>{seg.value}</React.Fragment>
              )
            )}
            {text.endsWith('\n') ? ' ' : null}
          </div>

          {sweepKey > 0 && secretCount > 0 && !reducedMotion && (
            <div
              key={sweepKey}
              ref={sweepBackdropRef}
              aria-hidden="true"
              className="pv-input-sweep-layer input-highlight-backdrop pointer-events-none select-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words font-mono text-[var(--code-size)] leading-relaxed p-4 text-transparent bg-transparent"
            >
              {highlightSegments.map((seg, idx) =>
                seg.highlighted ? (
                  <mark
                    key={`sweep-${seg.start}-${seg.end}-${idx}`}
                    className="bg-[var(--amber-bg-active)] text-transparent border-b border-[var(--amber)] rounded-[3px] p-0 m-0"
                    style={{
                      boxDecorationBreak: 'clone',
                      WebkitBoxDecorationBreak: 'clone'
                    }}
                  >
                    {seg.value}
                  </mark>
                ) : (
                  <React.Fragment key={idx}>{seg.value}</React.Fragment>
                )
              )}
              {text.endsWith('\n') ? ' ' : null}
            </div>
          )}

          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleEditorChange}
            onScroll={syncScroll}
            onMouseMove={handleTextareaMouseMove}
            onMouseLeave={handleTextareaMouseLeave}
            onClick={handleTextareaClick}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            autoComplete="off"
            placeholder="Paste or drop code, .env, DB URIs, keys, or PII..."
            style={{ cursor: hoveredInputId ? 'pointer' : 'text' }}
            className="relative z-10 w-full flex-1 min-h-0 block whitespace-pre-wrap break-words font-mono text-[var(--code-size)] leading-relaxed bg-transparent border-0 p-4 text-[var(--text)] placeholder:text-dim resize-none focus:outline-none overflow-auto"
          />
        </div>

        {isDragging && (
          <div className="pointer-events-none absolute inset-0 z-20 border-2 border-dashed border-accent bg-ground/90 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
            <Upload className="w-5 h-5 text-accent" />
            <span className="text-xs font-medium text-accent">
              Drop text or code file
            </span>
          </div>
        )}
      </div>

      {rulesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setRulesOpen(false)
            }
          }}
        >
          <div
            id="custom-rules-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Custom rules"
            className="w-full max-w-md rounded-[6px] bg-[var(--panel-raised)] border border-[var(--border-strong)] p-4 shadow-[0_1px_0_rgba(0,0,0,0.4)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <div className="flex items-baseline gap-2">
                <h3 className="text-sm font-semibold text-[var(--text)]">
                  Custom rules
                </h3>
                <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                  {`${customRules.length}/${MAX_CUSTOM_RULES}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setRulesOpen(false)}
                aria-label="Close custom rules"
                className="w-7 h-7 inline-flex items-center justify-center rounded-[6px] bg-transparent hover:bg-well text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddRule} noValidate className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="custom-rule-name"
                    className="block text-xs text-muted mb-1"
                  >
                    Rule name
                  </label>
                  <input
                    ref={ruleNameInputRef}
                    id="custom-rule-name"
                    type="text"
                    value={ruleName}
                    onChange={(e) => {
                      setRuleName(e.target.value.toUpperCase())
                      if (ruleValidation?.field === 'name') {
                        setRuleValidation(null)
                      }
                    }}
                    onBlur={() => handleFieldBlur('name')}
                    placeholder="CORP_KEY"
                    maxLength={32}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={ruleValidation?.field === 'name' ? 'true' : 'false'}
                    aria-describedby={
                      ruleValidation?.field === 'name'
                        ? 'custom-rule-error'
                        : undefined
                    }
                    className="w-full bg-well border border-line rounded-md px-2.5 py-1 font-mono text-xs text-ink placeholder:text-dim"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-rule-category"
                    className="block text-xs text-muted mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="custom-rule-category"
                    value={ruleCategory}
                    onChange={(e) => setRuleCategory(e.target.value)}
                    className="w-full bg-well border border-line rounded-md px-2.5 py-1 text-xs text-ink"
                  >
                    {RULE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-end gap-2">
                <div className="flex-1 min-w-0">
                  <label
                    htmlFor="custom-rule-pattern"
                    className="block text-xs text-muted mb-1"
                  >
                    Regex pattern
                  </label>
                  <input
                    ref={rulePatternInputRef}
                    id="custom-rule-pattern"
                    type="text"
                    value={rulePattern}
                    onChange={(e) => {
                      setRulePattern(e.target.value)
                      if (ruleValidation?.field === 'pattern') {
                        setRuleValidation(null)
                      }
                    }}
                    onBlur={() => handleFieldBlur('pattern')}
                    placeholder="corp_sec_[A-Za-z0-9]{8,}"
                    maxLength={MAX_PATTERN_CHARS}
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    aria-invalid={
                      ruleValidation?.field === 'pattern' ? 'true' : 'false'
                    }
                    aria-describedby={
                      ruleValidation?.field === 'pattern'
                        ? 'custom-rule-error'
                        : undefined
                    }
                    className="w-full bg-well border border-line rounded-md px-2.5 py-1 font-mono text-xs text-ink placeholder:text-dim"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-3 py-1 rounded-[6px] bg-[var(--amber)] text-[#0D0E10] hover:opacity-90 text-xs font-semibold transition-opacity duration-150 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>

              {ruleValidation && (
                <p
                  id="custom-rule-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs text-coral font-medium"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{ruleValidation.message}</span>
                </p>
              )}
            </form>

            {customRules.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {customRules.map((rule) => (
                  <span
                    key={rule.id}
                    title={`${rule.category}: /${rule.pattern}/`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--amber-bg)] border border-[var(--amber)]/40 text-[var(--amber)] text-xs font-mono max-w-full"
                  >
                    <span className="truncate">{`CUSTOM_${rule.name}`}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomRule?.(rule.id)}
                      aria-label={`Remove CUSTOM_${rule.name}`}
                      className="text-[var(--text-muted)] hover:text-[var(--red)] transition-colors duration-150 cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Panel>
  )
}
