import React from 'react'
import { Copy, Download, Fingerprint, ShieldAlert, ShieldCheck } from 'lucide-react'
import Panel from './Panel.jsx'
import PlaceholderChip from './PlaceholderChip.jsx'
import { bytes, split, splitByTerms, truncateHash } from '../lib/highlight.js'

const CATEGORY_BADGES = {
  secret: 'bg-crimson/15 text-crimson border-crimson/35',
  credential: 'bg-amber/15 text-amber-300 border-amber/35',
  pii: 'bg-cyan/15 text-cyan border-cyan/35',
  network: 'bg-emerald/15 text-emerald border-emerald/35'
}

export default function SanitizedPanel({
  sanitizeResult,
  activeTab,
  onTabChange,
  onNotify,
  loadedFileName = ''
}) {
  const entities = sanitizeResult?.entities || []
  const entityLookup = new Map(entities.map((e) => [e.placeholder, e]))
  const isShadowTwin = sanitizeResult?.masking_mode === 'SHADOW_TWIN'

  const handleCopy = async () => {
    if (!sanitizeResult) return
    const textToCopy =
      activeTab === 'json'
        ? JSON.stringify(sanitizeResult.outbound_payload, null, 2)
        : sanitizeResult.sanitized_text
    try {
      await navigator.clipboard.writeText(textToCopy)
      onNotify?.('Masked payload copied', 'success')
    } catch {
      onNotify?.('Unable to copy to clipboard', 'warn')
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

  const renderMaskedBody = () => {
    if (!sanitizeResult) {
      return (
        <div
          role="tabpanel"
          aria-labelledby={`sanitized-tab-${activeTab}`}
          tabIndex={0}
          className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-lineStrong p-6 text-center min-h-[360px]"
        >
          <p className="text-xs text-muted">
            No payload yet — click “Sanitize &amp; Send”.
          </p>
        </div>
      )
    }

    if (activeTab === 'json') {
      return (
        <pre
          role="tabpanel"
          aria-labelledby="sanitized-tab-json"
          tabIndex={0}
          className="flex-1 whitespace-pre-wrap font-mono text-[12px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 overflow-auto max-h-[520px] text-cyan/90 break-words"
        >
          {jsonString}
        </pre>
      )
    }

    if (activeTab === 'entities') {
      if (entities.length === 0) {
        return (
          <div
            role="tabpanel"
            aria-labelledby="sanitized-tab-entities"
            tabIndex={0}
            className="flex-1 flex items-center justify-center rounded-lg border border-dashed border-lineStrong p-6 text-center min-h-[360px]"
          >
            <p className="text-xs text-muted font-mono">
              No sensitive entities detected in this payload.
            </p>
          </div>
        )
      }

      return (
        <div
          role="tabpanel"
          aria-labelledby="sanitized-tab-entities"
          className="flex-1 flex flex-col min-h-0"
        >
          <div
            tabIndex={0}
            role="region"
            aria-label="Detected entities inspector"
            className="flex-1 overflow-auto max-h-[520px] rounded-lg border border-line bg-[#05070C]"
          >
            <table className="w-full text-left border-collapse font-mono text-[11px]">
              <thead className="sticky top-0 z-10 bg-raised text-[10px] uppercase tracking-wider text-muted border-b border-line">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                    Placeholder / Decoy
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                    Type
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                    Category
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                    Detector
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium whitespace-nowrap text-right">
                    Length
                  </th>
                </tr>
              </thead>
              <tbody>
                {entities.map((ent, idx) => {
                  const catClass =
                    CATEGORY_BADGES[ent.category] ||
                    'bg-raised text-muted border-line'
                  return (
                    <tr
                      key={`${ent.placeholder}-${ent.start}-${ent.end}-${idx}`}
                      className={idx % 2 === 0 ? 'bg-bg/40' : 'bg-raised/20'}
                    >
                      <th
                        scope="row"
                        className="px-3 py-2 font-normal text-left whitespace-nowrap"
                      >
                        <PlaceholderChip
                          value={ent.placeholder}
                          entityType={ent.entity_type}
                          length={ent.length}
                          variant={isShadowTwin ? 'decoy' : 'tag'}
                        />
                      </th>
                      <td
                        className={`px-3 py-2 whitespace-nowrap ${
                          ent.entity_type?.startsWith('CUSTOM_')
                            ? 'text-cyan font-semibold'
                            : 'text-ink'
                        }`}
                      >
                        {ent.entity_type}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border text-[10px] uppercase ${catClass}`}
                        >
                          {ent.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted whitespace-nowrap">
                        {ent.detector}
                      </td>
                      <td className="px-3 py-2 text-muted whitespace-nowrap text-right">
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

    return (
      <pre
        role="tabpanel"
        aria-labelledby="sanitized-tab-masked"
        tabIndex={0}
        className="flex-1 whitespace-pre-wrap font-mono text-[13px] leading-relaxed bg-[#05070C] border border-line rounded-lg p-3 overflow-auto max-h-[520px] text-ink break-words"
      >
        {segments.map((seg, idx) => {
          const isToken = seg.type === 'placeholder' || seg.type === 'match'
          if (!isToken) {
            return <React.Fragment key={idx}>{seg.value}</React.Fragment>
          }
          const ent = entityLookup.get(seg.value)
          return (
            <PlaceholderChip
              key={idx}
              value={seg.value}
              entityType={ent?.entity_type}
              length={ent?.length}
              variant={isShadowTwin ? 'decoy' : 'tag'}
            />
          )
        })}
      </pre>
    )
  }

  const leakPassed = sanitizeResult?.leak_guard?.passed
  const scanned = sanitizeResult?.leak_guard?.scanned_values ?? 0

  return (
    <Panel
      id="panel-sanitized"
      title="2 · SANITIZED NETWORK PAYLOAD"
      dotColor="cyan"
      meta="what actually leaves this machine"
      headerRight={
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Sanitized payload views"
            className="inline-flex items-center p-0.5 rounded-md bg-bg border border-line"
          >
            <button
              id="sanitized-tab-masked"
              type="button"
              role="tab"
              aria-selected={activeTab === 'masked'}
              onClick={() => onTabChange('masked')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-t border-b-2 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'masked'
                  ? 'bg-cyan/15 text-cyan border-cyan'
                  : 'text-muted hover:text-ink border-transparent'
              }`}
            >
              Masked text
            </button>
            <button
              id="sanitized-tab-json"
              type="button"
              role="tab"
              aria-selected={activeTab === 'json'}
              onClick={() => onTabChange('json')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-t border-b-2 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-cyan/15 text-cyan border-cyan'
                  : 'text-muted hover:text-ink border-transparent'
              }`}
            >
              Raw JSON
            </button>
            <button
              id="sanitized-tab-entities"
              type="button"
              role="tab"
              aria-selected={activeTab === 'entities'}
              onClick={() => onTabChange('entities')}
              className={`px-2 py-0.5 text-[11px] font-medium rounded-t border-b-2 transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                activeTab === 'entities'
                  ? 'bg-cyan/15 text-cyan border-cyan'
                  : 'text-muted hover:text-ink border-transparent'
              }`}
            >
              Entities ({entities.length})
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!sanitizeResult}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 transition-colors duration-150 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!sanitizeResult?.sanitized_text}
            title="Download sanitized text"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-raised border border-line hover:border-lineStrong text-xs text-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-1.5 text-muted">
            <Fingerprint className="w-3.5 h-3.5 text-cyan" />
            <span>{truncateHash(sanitizeResult?.payload_sha256, 16)}</span>
          </div>

          {sanitizeResult ? (
            leakPassed ? (
              <span className="inline-flex items-center gap-1 text-emerald font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>
                  Leak guard: PASSED ({scanned}/{scanned})
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-crimson font-medium">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Leak guard: TRIPPED (LEAK_GUARD_TRIPPED)</span>
              </span>
            )
          ) : (
            <span className="text-dim">Leak guard: IDLE</span>
          )}

          <span className="text-muted">{payloadBytes}</span>
        </div>
      }
    >
      {renderMaskedBody()}
    </Panel>
  )
}
