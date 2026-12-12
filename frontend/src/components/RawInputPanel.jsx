import React from 'react'
import { ClipboardPaste, Eraser, Loader2, ScanSearch, Send } from 'lucide-react'
import Panel from './Panel.jsx'
import { countLines } from '../lib/format.js'

const MAX_CHARS = 50000

const TASK_OPTIONS = [
  { value: 'explain', label: 'Explain' },
  { value: 'fix_code', label: 'Fix Code' },
  { value: 'review', label: 'Security Review' },
  { value: 'summarize', label: 'Summarize' },
  { value: 'custom', label: 'Custom' }
]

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
  sanitizing
}) {
  const charCount = text.length
  const lineCount = countLines(text)
  const nearLimit = charCount > MAX_CHARS * 0.8
  const canSubmit = text.trim().length > 0 && !loading

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText()
      if (clip) {
        onTextChange(clip)
        onNotify?.('Pasted from clipboard', 'success')
      }
    } catch {
      onNotify?.('Clipboard access denied — press Ctrl+V inside the editor', 'warn')
    }
  }

  return (
    <Panel
      id="panel-raw-input"
      title="1 · RAW INPUT"
      dotColor="crimson"
      meta={`${charCount.toLocaleString()} chars · ${lineCount} lines`}
      headerRight={
        <button
          type="button"
          onClick={handlePaste}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink transition-colors duration-150 cursor-pointer"
        >
          <ClipboardPaste className="w-3.5 h-3.5" />
          <span>Paste</span>
        </button>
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

      <textarea
        rows={18}
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        placeholder="Paste code, config, DB URIs, API keys, or customer PII here…"
        className="w-full flex-1 font-mono text-[13px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 text-ink placeholder:text-dim resize-none focus:outline-none focus:border-lineStrong"
      />
    </Panel>
  )
}
