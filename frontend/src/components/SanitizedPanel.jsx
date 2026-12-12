import React, { useEffect, useRef, useState } from 'react'
import { Copy, Download } from 'lucide-react'
import Panel from './Panel.jsx'
import PlaceholderChip from './PlaceholderChip.jsx'
import { useReducedMotion } from '../hooks/useReducedMotion.js'
import { bytes, split, splitByTerms } from '../lib/highlight.js'

const CATEGORY_BADGES = {
  secret: 'bg-coralTint text-coral border-coral/35',
  credential: 'bg-accentTint text-accent border-accent/35',
  pii: 'bg-plumTint text-ink border-plum/50',
  network: 'bg-sageTint text-sage border-sage/35'
}

export default function SanitizedPanel({
  sanitizeResult,
  stats,
  activeTab,
  onTabChange,
  onNotify,
  loadedFileName = '',
  analyzeRunSeq = 0,
  analyzeResultSeq = 0
}) {
  const reducedMotion = useReducedMotion()
  const [maskAnimateKey, setMaskAnimateKey] = useState(0)
  const lastAnimatedRunRef = useRef(0)

  const entities = sanitizeResult?.entities || []
  const uniqueEntities = stats?.uniqueEntities || []
  const uniqueCount = stats?.unique ?? 0
  const entityLookup = new Map(entities.map((e) => [e.placeholder, e]))
  const isShadowTwin = sanitizeResult?.masking_mode === 'SHADOW_TWIN'

  useEffect(() => {
    if (reducedMotion || !analyzeRunSeq) {
      setMaskAnimateKey(0)
      return undefined
    }
    if (entities.length === 0) return undefined
    if (lastAnimatedRunRef.current === analyzeRunSeq) return undefined
    lastAnimatedRunRef.current = analyzeRunSeq
    let endTimer = null
    const startTimer = setTimeout(() => {
      setMaskAnimateKey(analyzeRunSeq)
      endTimer = setTimeout(() => {
        setMaskAnimateKey(0)
      }, 450)
    }, 320)
    return () => {
      clearTimeout(startTimer)
      if (endTimer) clearTimeout(endTimer)
    }
  }, [analyzeRunSeq, analyzeResultSeq, entities.length, reducedMotion])

  const handleCopy = async () => {
    if (!sanitizeResult) return
    const textToCopy =
      activeTab === 'json'
        ? JSON.stringify(sanitizeResult.outbound_payload, null, 2)
        : sanitizeResult.sanitized_text
    try {
      await navigator.clipboard.writeText(textToCopy)
      onNotify?.('Payload copied', 'success')
    } catch {
      onNotify?.('Unable to copy', 'warn')
    }
  }

  const handleDownload = () => {
    if (!sanitizeResult?.sanitized_text) return
    const safeBaseName = loadedFileName
      ? loadedFileName.replace(/^.*[\\/]/, '')
      : ''
    const filename = safeBaseName
      ? `sanitized_${safeBaseName}`
      : 'sanitized_payload.txt'
    const blob = new Blob([sanitizeResult.sanitized_text], {
      type: 'text/plain;charset=utf-8'
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    onNotify?.(`Downloaded ${filename}`, 'success')
  }

  const jsonString = sanitizeResult
    ? JSON.stringify(sanitizeResult.outbound_payload, null, 2)
    : ''
  const payloadBytes = sanitizeResult ? bytes(new Blob([jsonString]).size) : '0 B'

  const sanitizedTabList = ['masked', 'json', 'entities']
  const handleTabKeyDown = (e) => {
    const idx = sanitizedTabList.indexOf(activeTab)
    if (idx === -1) return
    let nextIdx = idx
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % sanitizedTabList.length
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + sanitizedTabList.length) % sanitizedTabList.length
    else if (e.key === 'Home') nextIdx = 0
    else if (e.key === 'End') nextIdx = sanitizedTabList.length - 1
    else return
    e.preventDefault()
    const nextTab = sanitizedTabList[nextIdx]
    onTabChange(nextTab)
    document.getElementById(`sanitized-tab-${nextTab}`)?.focus()
  }

  const renderMaskedBody = () => {
    if (!sanitizeResult) {
      return (
        <div
          id={`sanitized-tabpanel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`sanitized-tab-${activeTab}`}
          tabIndex={0}
          className="flex-1 flex items-center justify-center rounded-md bg-well p-6 text-center min-h-[360px]"
        >
          <p className="text-xs text-dim">
            Select a sample or enter text to preview.
          </p>
        </div>
      )
    }

    if (activeTab === 'json') {
      return (
        <pre
          id="sanitized-tabpanel-json"
          role="tabpanel"
          aria-labelledby="sanitized-tab-json"
          tabIndex={0}
          className="flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[var(--code-size)] leading-relaxed bg-well border border-line rounded-md p-3 overflow-y-auto overflow-x-hidden max-h-[520px] text-[var(--text)]"
        >
          {jsonString}
        </pre>
      )
    }

    if (activeTab === 'entities') {
      if (uniqueEntities.length === 0) {
        return (
          <div
            id="sanitized-tabpanel-entities"
            role="tabpanel"
            aria-labelledby="sanitized-tab-entities"
            tabIndex={0}
            className="flex-1 flex items-center justify-center rounded-md bg-well p-6 text-center min-h-[360px]"
          >
            <p className="text-xs text-dim font-mono">No entities detected.</p>
          </div>
        )
      }

      return (
        <div
          id="sanitized-tabpanel-entities"
          role="tabpanel"
          aria-labelledby="sanitized-tab-entities"
          className="flex-1 flex flex-col min-h-0"
        >
          <div
            tabIndex={0}
            role="region"
            aria-label="Detected entities"
            className="flex-1 overflow-y-auto overflow-x-hidden max-h-[520px] rounded-md border border-line bg-well"
          >
            <table className="w-full table-fixed text-left border-collapse font-mono text-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-raised text-muted border-b border-line">
                <tr>
                  <th scope="col" className="px-2.5 py-2 font-medium">
                    Token
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-medium">
                    Type
                  </th>
                  <th scope="col" className="w-[84px] px-2.5 py-2 font-medium whitespace-nowrap">
                    Category
                  </th>
                  <th scope="col" className="w-[84px] px-2.5 py-2 font-medium whitespace-nowrap">
                    Detector
                  </th>
                  <th scope="col" className="w-[44px] px-2.5 py-2 font-medium whitespace-nowrap text-right">
                    Len
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {uniqueEntities.map((ent, idx) => {
                  const catClass =
                    CATEGORY_BADGES[ent.category] ||
                    'bg-raised text-muted border-line'
                  return (
                    <tr
                      key={`${ent.placeholder}-${idx}`}
                      className="hover:bg-surface/60"
                    >
                      <th
                        scope="row"
                        className="px-2.5 py-2 font-normal text-left align-top [overflow-wrap:anywhere]"
                      >
                        <PlaceholderChip
                          value={ent.placeholder}
                          entityId={ent.placeholder}
                          entityType={ent.entity_type}
                          variant={isShadowTwin ? 'decoy' : 'tag'}
                        />
                      </th>
                      <td
                        className={`px-2.5 py-2 align-top [overflow-wrap:anywhere] ${
                          ent.entity_type?.startsWith('CUSTOM_')
                            ? 'text-accent font-semibold'
                            : 'text-[var(--text)]'
                        }`}
                      >
                        <span>{ent.entity_type}</span>
                        {ent.occurrences > 1 && (
                          <span className="ml-1.5 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                            {`×${ent.occurrences}`}
                          </span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border text-xs ${catClass}`}
                        >
                          {ent.category}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 align-top text-muted whitespace-nowrap truncate">
                        {ent.detector}
                      </td>
                      <td className="px-2.5 py-2 align-top text-muted whitespace-nowrap text-right">
                        {ent.length}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    const segments = isShadowTwin
      ? splitByTerms(
          sanitizeResult.sanitized_text,
          entities.map((e) => e.placeholder)
        )
      : split(sanitizeResult.sanitized_text)

    const tokenTotal = segments.filter(
      (s) => s.type === 'placeholder' || s.type === 'match'
    ).length
    let tokenCursor = 0

    return (
      <pre
        id="sanitized-tabpanel-masked"
        role="tabpanel"
        aria-labelledby="sanitized-tab-masked"
        tabIndex={0}
        className="flex-1 whitespace-pre-wrap [overflow-wrap:anywhere] font-mono text-[var(--code-size)] leading-relaxed bg-well border border-line rounded-md p-3 overflow-y-auto overflow-x-hidden max-h-[520px] text-[var(--text)]"
      >
        {segments.map((seg, idx) => {
          const isToken = seg.type === 'placeholder' || seg.type === 'match'
          if (!isToken) {
            return <React.Fragment key={idx}>{seg.value}</React.Fragment>
          }
          const ent = entityLookup.get(seg.value)
          const staggerIndex = tokenCursor
          tokenCursor += 1
          return (
            <PlaceholderChip
              key={
                maskAnimateKey > 0
                  ? `${maskAnimateKey}-${staggerIndex}`
                  : idx
              }
              value={seg.value}
              entityId={ent?.placeholder ?? seg.value}
              entityType={ent?.entity_type}
              variant={isShadowTwin ? 'decoy' : 'tag'}
              staggerIndex={staggerIndex}
              staggerTotal={tokenTotal}
              animateMask={maskAnimateKey > 0}
            />
          )
        })}
      </pre>
    )
  }

  const leakPassed = sanitizeResult?.leak_guard?.passed

  return (
    <Panel
      id="panel-sanitized"
      title="What leaves your device"
      statusText="Only this is sent to Gemini"
      statusTone="amber"
      accentTop
      headerRight={
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Payload views"
            onKeyDown={handleTabKeyDown}
            className="inline-flex items-center gap-3 border-b border-[var(--border)]"
          >
            <button
              id="sanitized-tab-masked"
              type="button"
              role="tab"
              aria-selected={activeTab === 'masked'}
              aria-controls="sanitized-tabpanel-masked"
              tabIndex={activeTab === 'masked' ? 0 : -1}
              onClick={() => onTabChange('masked')}
              className={`pb-1.5 pt-0.5 text-xs font-medium border-b-2 -mb-px transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'masked'
                  ? 'text-[var(--text)] border-[var(--amber)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text)]'
              }`}
            >
              Payload
            </button>
            <button
              id="sanitized-tab-json"
              type="button"
              role="tab"
              aria-selected={activeTab === 'json'}
              aria-controls="sanitized-tabpanel-json"
              tabIndex={activeTab === 'json' ? 0 : -1}
              onClick={() => onTabChange('json')}
              className={`pb-1.5 pt-0.5 text-xs font-medium border-b-2 -mb-px transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'json'
                  ? 'text-[var(--text)] border-[var(--amber)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text)]'
              }`}
            >
              JSON
            </button>
            <button
              id="sanitized-tab-entities"
              type="button"
              role="tab"
              aria-selected={activeTab === 'entities'}
              aria-controls="sanitized-tabpanel-entities"
              tabIndex={activeTab === 'entities' ? 0 : -1}
              onClick={() => onTabChange('entities')}
              className={`pb-1.5 pt-0.5 text-xs font-medium border-b-2 -mb-px transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'entities'
                  ? 'text-[var(--text)] border-[var(--amber)]'
                  : 'text-[var(--text-muted)] border-transparent hover:text-[var(--text)]'
              }`}
            >
              {`Entities (${uniqueCount})`}
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!sanitizeResult}
            title="Copy payload"
            aria-label="Copy payload"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!sanitizeResult?.sanitized_text}
            title="Download sanitized file"
            aria-label="Download sanitized file"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-well border border-line hover:bg-raised text-xs text-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          {sanitizeResult?.payload_sha256 ? (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(sanitizeResult.payload_sha256)
                  onNotify?.('Integrity hash copied', 'success')
                } catch {
                  onNotify?.('Unable to copy', 'warn')
                }
              }}
              title={`SHA-256: ${sanitizeResult.payload_sha256}`}
              className="font-sans text-xs text-dim hover:text-ink underline decoration-line underline-offset-2 transition-colors duration-150 cursor-pointer"
            >
              Integrity hash
            </button>
          ) : (
            <span
              title="SHA-256 unavailable until sanitized"
              className="font-sans text-xs text-dim"
            >
              Integrity hash
            </span>
          )}

          {sanitizeResult ? (
            leakPassed ? (
              <span className="font-sans text-sage font-medium">
                {`Outbound check passed · 0 of ${uniqueCount} ${
                  uniqueCount === 1 ? 'secret' : 'secrets'
                } in request`}
              </span>
            ) : (
              <span className="font-sans text-coral font-medium">
                Outbound check tripped
              </span>
            )
          ) : (
            <span className="font-sans text-dim">Outbound check idle</span>
          )}

          <span className="font-mono text-dim">{payloadBytes}</span>
        </div>
      }
    >
      {renderMaskedBody()}
    </Panel>
  )
}
