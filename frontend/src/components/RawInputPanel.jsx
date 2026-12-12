import React, { useRef, useState } from 'react'
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Eraser,
  FileText,
  Loader2,
  Plus,
  ScanSearch,
  Send,
  Upload,
  X
} from 'lucide-react'
import Panel from './Panel.jsx'
import { countLines } from '../lib/format.js'

const MAX_CHARS = 50000
const MAX_CUSTOM_RULES = 10
const MAX_PATTERN_CHARS = 200
const RULE_NAME_RE = /^[A-Z][A-Z0-9_]{1,31}$/
const ACCEPTED_FILE_EXTENSIONS =
  '.env,.py,.js,.jsx,.ts,.tsx,.json,.yaml,.yml,.txt,.log,.csv,.md,.sql,.conf,.ini,.toml'

const RULE_CATEGORIES = ['secret', 'credential', 'pii', 'network']

const TASK_OPTIONS = [
  { value: 'explain', label: 'Explain' },
  { value: 'fix_code', label: 'Fix Code' },
  { value: 'review', label: 'Security Review' },
  { value: 'summarize', label: 'Summarize' },
  { value: 'custom', label: 'Custom' }
]

function validateCustomRule(name, pattern, existingRules) {
  const cleanName = name.trim().toUpperCase()
  if (!RULE_NAME_RE.test(cleanName)) {
    return {
      field: 'name',
      message: 'Name must be 2–32 chars (A–Z, 0–9, _), starting with a letter.'
    }
  }
  if (existingRules.some((r) => r.name === cleanName)) {
    return {
      field: 'name',
      message: `Rule CUSTOM_${cleanName} already exists.`
    }
  }
  if (existingRules.length >= MAX_CUSTOM_RULES) {
    return {
      field: 'name',
      message: `Maximum ${MAX_CUSTOM_RULES} custom rules allowed.`
    }
  }
  if (!pattern || !pattern.trim()) {
    return {
      field: 'pattern',
      message: 'Regex pattern must not be empty.'
    }
  }
  if (pattern.length > MAX_PATTERN_CHARS) {
    return {
      field: 'pattern',
      message: `Pattern cannot exceed ${MAX_PATTERN_CHARS} characters.`
    }
  }
  if (!/^\(\?[imsxauL]+\)/.test(pattern) && !/\(\?P</.test(pattern)) {
    try {
      const re = new RegExp(pattern)
      if (re.test('')) {
        return {
          field: 'pattern',
          message: 'Pattern must not match an empty string.'
        }
      }
    } catch {
      return {
        field: 'pattern',
        message: 'Invalid regular expression syntax.'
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
  onLoadedFileNameChange
}) {
  const fileInputRef = useRef(null)
  const ruleNameInputRef = useRef(null)
  const rulePatternInputRef = useRef(null)

  const [isDragging, setIsDragging] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)
  const [ruleName, setRuleName] = useState('')
  const [rulePattern, setRulePattern] = useState('')
  const [ruleCategory, setRuleCategory] = useState('secret')
  const [ruleValidation, setRuleValidation] = useState(null)

  const charCount = text.length
  const lineCount = countLines(text)
  const nearLimit = charCount > MAX_CHARS * 0.8
  const canSubmit = text.trim().length > 0 && !loading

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
        onNotify?.(
          `Binary file rejected (${file.name}) — upload plain text or code`,
          'error'
        )
        return
      }
      if (content.length > MAX_CHARS) {
        onNotify?.(
          `File "${file.name}" exceeds ${MAX_CHARS.toLocaleString()} chars (${content.length.toLocaleString()} chars)`,
          'error'
        )
        return
      }
      onTextChange(content)
      onLoadedFileNameChange?.(file.name)
      onNotify?.(
        `Loaded ${file.name} (${content.length.toLocaleString()} chars)`,
        'success'
      )
    }
    reader.onerror = () => {
      onNotify?.('Unable to read selected file', 'error')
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
      onNotify?.('Clipboard access denied — press Ctrl+V inside the editor', 'warn')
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
      title="1 · RAW INPUT"
      dotColor="crimson"
      meta={`${charCount.toLocaleString()} chars · ${lineCount} lines`}
      headerRight={
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_FILE_EXTENSIONS}
            onChange={handleFileInputChange}
            className="sr-only"
            aria-label="Upload file for sanitization"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Upload .env, code, config, or log file (max 50,000 chars)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload file</span>
          </button>
          <button
            type="button"
            onClick={handlePaste}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste</span>
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span
              className={`font-mono text-[11px] ${
                nearLimit ? 'text-amber-300 font-semibold' : 'text-muted'
              }`}
            >
              {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
            </span>
            <button
              type="button"
              onClick={onClear}
              disabled={!text && !instruction}
              className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSanitizeOnly}
              disabled={!text.trim() || sanitizing || loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan/50 text-cyan hover:bg-cyan/10 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-medium transition-colors duration-150 cursor-pointer"
            >
              <ScanSearch className="w-3.5 h-3.5" />
              <span>Mask only</span>
            </button>

            <button
              type="button"
              onClick={onAnalyze}
              disabled={!canSubmit}
              aria-busy={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald hover:bg-emerald/90 text-bg font-semibold text-xs disabled:opacity-40 disabled:cursor-not-allowed shadow-glow transition-all duration-150 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Sanitizing…</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Sanitize &amp; Send</span>
                </>
              )}
            </button>
          </div>
        </div>
      }
    >
      <div className="mb-3">
        <div className="text-[11px] uppercase tracking-wider text-muted font-medium mb-1.5">
          Load a sample leak
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {samples.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onLoadSample(s.id)}
              className="text-left p-2 rounded-lg bg-raised border border-line hover:border-lineStrong hover:bg-raised/80 transition-colors duration-150 cursor-pointer"
            >
              <div className="text-xs font-medium text-ink truncate">{s.title}</div>
              <div className="text-[11px] text-muted truncate">{s.subtitle}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <label className="text-[11px] text-muted uppercase tracking-wider font-medium">
          Task
        </label>
        <select
          value={task}
          onChange={(e) => onTaskChange(e.target.value)}
          className="bg-bg border border-line rounded-md px-2.5 py-1 text-xs text-ink focus:outline-none focus:border-emerald/60"
        >
          {TASK_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={instruction}
          onChange={(e) => onInstructionChange(e.target.value)}
          placeholder="Optional prompt instruction (also sanitized locally)…"
          className="flex-1 min-w-[180px] bg-bg border border-line rounded-md px-2.5 py-1 text-xs text-ink placeholder:text-dim focus:outline-none focus:border-emerald/60"
        />
      </div>

      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative flex-1 flex flex-col min-h-0 rounded-lg transition-colors duration-150 ${
          isDragging ? 'ring-2 ring-emerald/70 bg-emerald/5' : ''
        }`}
      >
        {loadedFileName && (
          <div className="flex items-center justify-between gap-2 mb-2 px-2.5 py-1 rounded-md bg-raised border border-line text-[11px] font-mono text-cyan">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{loadedFileName}</span>
            </span>
            <button
              type="button"
              onClick={() => onLoadedFileNameChange?.('')}
              aria-label="Clear loaded filename"
              className="text-muted hover:text-ink transition-colors duration-150 cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        <textarea
          rows={17}
          value={text}
          onChange={handleEditorChange}
          placeholder="Paste or drop .env, code, config, DB URIs, API keys, or customer PII here…"
          className={`w-full flex-1 font-mono text-[13px] leading-relaxed bg-[#05070C] border rounded-lg p-3 text-ink placeholder:text-dim resize-y focus:outline-none ${
            isDragging
              ? 'border-emerald'
              : 'border-line focus:border-lineStrong'
          }`}
        />

        {isDragging && (
          <div className="pointer-events-none absolute inset-0 rounded-lg border-2 border-dashed border-emerald bg-bg/85 backdrop-blur-[1px] flex flex-col items-center justify-center gap-1.5 p-4 text-center">
            <Upload className="w-6 h-6 text-emerald" />
            <span className="text-xs font-semibold text-emerald">
              Drop file to load locally
            </span>
            <span className="text-[11px] font-mono text-muted">
              Plain text / code up to 50,000 chars · binary files rejected
            </span>
          </div>
        )}
      </div>

      <div className="mt-3 rounded-lg border border-line bg-raised/40 overflow-hidden">
        <button
          type="button"
          onClick={() => setRulesOpen((prev) => !prev)}
          aria-expanded={rulesOpen}
          aria-controls="custom-rules-drawer"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-raised/70 transition-colors duration-150 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
            {rulesOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
            )}
            <span>Custom Policy Rules ({customRules.length})</span>
          </span>
          <span className="text-[11px] font-mono text-muted">
            {customRules.length > 0
              ? `${customRules.length}/${MAX_CUSTOM_RULES} active`
              : 'regex detector'}
          </span>
        </button>

        {rulesOpen && (
          <div
            id="custom-rules-drawer"
            className="px-3 pb-3 pt-2 border-t border-line space-y-2.5 bg-bg/40"
          >
            <form onSubmit={handleAddRule} noValidate className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="custom-rule-name"
                    className="block text-[10px] uppercase tracking-wider text-muted font-medium mb-1"
                  >
                    Name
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
                    className="w-full bg-[#05070C] border border-line rounded-md px-2.5 py-1 font-mono text-xs text-ink placeholder:text-dim focus:outline-none focus:border-cyan/60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="custom-rule-category"
                    className="block text-[10px] uppercase tracking-wider text-muted font-medium mb-1"
                  >
                    Category
                  </label>
                  <select
                    id="custom-rule-category"
                    value={ruleCategory}
                    onChange={(e) => setRuleCategory(e.target.value)}
                    className="w-full bg-[#05070C] border border-line rounded-md px-2.5 py-1 text-xs text-ink focus:outline-none focus:border-cyan/60"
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
                    className="block text-[10px] uppercase tracking-wider text-muted font-medium mb-1"
                  >
                    Regex Pattern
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
                    className="w-full bg-[#05070C] border border-line rounded-md px-2.5 py-1 font-mono text-xs text-ink placeholder:text-dim focus:outline-none focus:border-cyan/60"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 px-3 py-1 rounded-md border border-cyan/50 bg-cyan/10 text-cyan hover:bg-cyan/20 text-xs font-medium transition-colors duration-150 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Rule</span>
                </button>
              </div>

              {ruleValidation && (
                <p
                  id="custom-rule-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-[11px] text-crimson font-medium"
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
                    title={`${rule.category} · /${rule.pattern}/`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-cyan/10 border border-cyan/30 text-cyan text-[11px] font-mono max-w-full"
                  >
                    <span className="truncate">CUSTOM_{rule.name}</span>
                    <span className="text-[10px] text-muted">
                      {rule.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomRule?.(rule.id)}
                      aria-label={`Remove rule CUSTOM_${rule.name}`}
                      className="text-muted hover:text-crimson transition-colors duration-150 cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}
