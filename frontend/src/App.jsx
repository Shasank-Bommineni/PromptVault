import React, { useEffect, useMemo, useState } from 'react'
import { AlertOctagon, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import AuditLog from './components/AuditLog.jsx'
import { EntityLinkProvider } from './components/EntityLinkContext.jsx'
import Header from './components/Header.jsx'
import OutboundDrawer from './components/OutboundDrawer.jsx'
import RawInputPanel from './components/RawInputPanel.jsx'
import ResponsePanel from './components/ResponsePanel.jsx'
import SanitizedPanel from './components/SanitizedPanel.jsx'
import SecurityProofModal from './components/SecurityProofModal.jsx'
import StatStrip from './components/StatStrip.jsx'
import Toast from './components/Toast.jsx'
import { useAnalyze } from './hooks/useAnalyze.js'
import { getStats } from './lib/stats.js'

function PanelConnector({ label, direction = 'right' }) {
  const Icon = direction === 'left' ? ChevronLeft : ChevronRight
  return (
    <div
      aria-hidden="true"
      className="h-6 xl:h-auto xl:w-6 flex xl:flex-col items-center justify-center gap-1.5 select-none"
    >
      <span className="h-px flex-1 xl:h-auto xl:w-px xl:flex-1 bg-[var(--border)]" />
      <div className="flex xl:flex-col items-center gap-0.5 text-[10px] leading-none text-[var(--text-muted)] whitespace-nowrap">
        <Icon className="w-3 h-3 shrink-0" />
        <span>{label}</span>
      </div>
      <span className="h-px flex-1 xl:h-auto xl:w-px xl:flex-1 bg-[var(--border)]" />
    </div>
  )
}

export default function App() {
  const {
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
    toasts,
    addToast,
    dismissToast,
    health,
    backendOffline,
    retryHealth,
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
  } = useAnalyze()

  const [securityModalOpen, setSecurityModalOpen] = useState(false)
  const [outboundDrawerOpen, setOutboundDrawerOpen] = useState(false)
  const [auditModalOpen, setAuditModalOpen] = useState(false)
  const [presentationMode, setPresentationMode] = useState(false)
  const [renderedStats, setRenderedStats] = useState(null)

  useEffect(() => {
    if (!analyzeResult) {
      setRenderedStats(null)
    }
  }, [analyzeResult])

  useEffect(() => {
    const root = document.documentElement
    if (presentationMode) {
      root.style.fontSize = '125%'
      root.setAttribute('data-presentation', 'true')
    } else {
      root.style.fontSize = ''
      root.removeAttribute('data-presentation')
    }
    return () => {
      root.style.fontSize = ''
      root.removeAttribute('data-presentation')
    }
  }, [presentationMode])

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (text.trim().length > 0 && !loading) {
          e.preventDefault()
          runAnalyze()
        }
        return
      }
      if (
        e.shiftKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'P' || e.key === 'p')
      ) {
        const tag = e.target?.tagName?.toLowerCase()
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          e.target?.isContentEditable
        ) {
          return
        }
        e.preventDefault()
        setPresentationMode((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [text, loading, runAnalyze])

  const handleOpenSecurityProof = () => {
    setSecurityModalOpen(true)
    triggerSelfTest()
  }

  const handleViewOutboundJson = () => {
    setOutboundDrawerOpen(true)
  }

  const stats = useMemo(
    () => getStats(sanitizeResult, analyzeResult, vaultStats, renderedStats),
    [sanitizeResult, analyzeResult, vaultStats, renderedStats]
  )

  const composedLocal = instruction?.trim()
    ? `${instruction.trim()}\n\n${text}`
    : text
  const linkEntities = sanitizeResult?.entities || analyzeResult?.entities || []

  return (
    <div className="h-[100dvh] w-full overflow-hidden grid grid-rows-[48px_minmax(0,1fr)_72px] bg-ground text-ink">
      <Header
        mode={mode}
        onModeChange={setModeAndResanitize}
        maskingMode={maskingMode}
        onMaskingModeChange={setMaskingModeAndResanitize}
        health={health}
        risk={sanitizeResult?.risk}
        stats={stats}
        loading={loading}
        selfTestLoading={selfTestLoading}
        onVerifyFirewall={handleOpenSecurityProof}
        presentationMode={presentationMode}
        onTogglePresentation={() => setPresentationMode((prev) => !prev)}
      />

      {backendOffline && (
        <div className="fixed top-12 inset-x-0 z-40 bg-coralTint border-b border-coral/40 px-5 py-2">
          <div
            className={`mx-auto flex flex-wrap items-center justify-between gap-2 text-xs ${
              presentationMode ? 'max-w-none w-full' : 'max-w-[1920px]'
            }`}
          >
            <div className="flex items-center gap-2 text-coral font-medium">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>Backend offline: run start-backend.ps1</span>
            </div>
            <button
              type="button"
              onClick={retryHealth}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-coral/50 text-coral hover:bg-surface font-medium transition-colors duration-150 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      <main
        className={`min-h-0 overflow-hidden mx-auto w-full px-4 py-3 ${
          presentationMode ? 'max-w-none' : 'max-w-[1920px]'
        }`}
      >
        <EntityLinkProvider
          entities={linkEntities}
          composedLocal={composedLocal}
          occurrencesByPlaceholder={stats.occurrencesByPlaceholder}
        >
          <div className="h-full min-h-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)_24px_minmax(0,1fr)] gap-3">
            <RawInputPanel
              text={text}
              onTextChange={setText}
              task={task}
              onTaskChange={setTask}
              instruction={instruction}
              onInstructionChange={setInstruction}
              detectedEntities={sanitizeResult?.entities}
              sanitizeSnapshot={sanitizeSnapshot}
              samples={samples}
              onLoadSample={loadSample}
              onSanitizeOnly={runSanitize}
              onAnalyze={runAnalyze}
              onClear={clearInput}
              onNotify={addToast}
              loading={loading}
              sanitizing={sanitizing}
              customRules={customRules}
              onAddCustomRule={addCustomRule}
              onRemoveCustomRule={removeCustomRule}
              loadedFileName={loadedFileName}
              onLoadedFileNameChange={setLoadedFileName}
              analyzeRunSeq={analyzeRunSeq}
              stats={stats}
            />

            <PanelConnector label="mask →" direction="right" />

            <SanitizedPanel
              sanitizeResult={sanitizeResult}
              stats={stats}
              activeTab={sanitizedTab}
              onTabChange={setSanitizedTab}
              onNotify={addToast}
              loadedFileName={loadedFileName}
              analyzeRunSeq={analyzeRunSeq}
              analyzeResultSeq={analyzeResultSeq}
            />

            <PanelConnector label="← restore" direction="left" />

            <ResponsePanel
              analyzeResult={analyzeResult}
              analyzeResultSeq={analyzeResultSeq}
              rawText={text}
              instruction={instruction}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onNotify={addToast}
              onRehydrateExternal={rehydrateExternal}
              sessionEntities={sessionEntities}
              stats={stats}
              onRenderedStats={setRenderedStats}
            />
          </div>
        </EntityLinkProvider>
      </main>

      <StatStrip
        sanitizeResult={sanitizeResult}
        stats={stats}
        vaultStats={vaultStats}
        auditTotal={auditTotal}
        presentationMode={presentationMode}
        onViewOutboundJson={handleViewOutboundJson}
        onExportCertificate={downloadComplianceReport}
        onOpenAudit={() => setAuditModalOpen(true)}
        onPurge={purge}
      />

      {!presentationMode && (
        <AuditLog
          open={auditModalOpen}
          onClose={() => setAuditModalOpen(false)}
          rows={auditRows}
          total={auditTotal}
          onRefresh={refreshAudit}
          onExportAudit={downloadComplianceReport}
        />
      )}

      <SecurityProofModal
        open={securityModalOpen}
        result={selfTestResult}
        loading={selfTestLoading}
        onRerun={triggerSelfTest}
        onClose={() => setSecurityModalOpen(false)}
      />

      <OutboundDrawer
        open={outboundDrawerOpen}
        onClose={() => setOutboundDrawerOpen(false)}
        sanitizeResult={sanitizeResult}
        onNotify={addToast}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
