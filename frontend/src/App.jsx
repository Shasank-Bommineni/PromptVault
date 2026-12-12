import React, { useState } from 'react'
import { AlertOctagon, ChevronRight, RefreshCw } from 'lucide-react'
import AuditLog from './components/AuditLog.jsx'
import Header from './components/Header.jsx'
import RawInputPanel from './components/RawInputPanel.jsx'
import ResponsePanel from './components/ResponsePanel.jsx'
import SanitizedPanel from './components/SanitizedPanel.jsx'
import SecurityProofModal from './components/SecurityProofModal.jsx'
import StatStrip from './components/StatStrip.jsx'
import Toast from './components/Toast.jsx'
import { useAnalyze } from './hooks/useAnalyze.js'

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

  const inFlight = loading || sanitizing

  const handleOpenSecurityProof = () => {
    setSecurityModalOpen(true)
    triggerSelfTest()
  }

  const handleViewOutboundJson = () => {
    setSanitizedTab('json')
    const el = document.getElementById('panel-sanitized')
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        mode={mode}
        onModeChange={setModeAndResanitize}
        maskingMode={maskingMode}
        onMaskingModeChange={setMaskingModeAndResanitize}
        health={health}
        risk={sanitizeResult?.risk}
        loading={loading}
        selfTestLoading={selfTestLoading}
        onVerifyFirewall={handleOpenSecurityProof}
        onPurge={purge}
      />

      {backendOffline && (
        <div className="bg-crimson/15 border-b border-crimson/40 px-6 py-2.5">
          <div className="mx-auto max-w-[1800px] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-crimson font-medium">
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>Backend offline — run start-backend.ps1</span>
            </div>
            <button
              type="button"
              onClick={retryHealth}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-crimson/50 text-crimson hover:bg-crimson/15 font-medium transition-colors duration-150 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 mx-auto w-full max-w-[1800px] px-6 py-6">
        <div className="hidden xl:flex items-center justify-center gap-2 mb-3 text-[11px] font-mono text-muted">
          <span>Local Browser</span>
          <ChevronRight
            className={`w-4 h-4 transition-colors duration-150 ${
              inFlight ? 'text-cyan animate-pulse' : 'text-[#2A3548]'
            }`}
          />
          <span>Sanitized Proxy (127.0.0.1:8000)</span>
          <ChevronRight
            className={`w-4 h-4 transition-colors duration-150 ${
              inFlight ? 'text-cyan animate-pulse' : 'text-[#2A3548]'
            }`}
          />
          <span>Local Re-Hydration</span>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <RawInputPanel
            text={text}
            onTextChange={setText}
            task={task}
            onTaskChange={setTask}
            instruction={instruction}
            onInstructionChange={setInstruction}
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
          />

          <SanitizedPanel
            sanitizeResult={sanitizeResult}
            activeTab={sanitizedTab}
            onTabChange={setSanitizedTab}
            onNotify={addToast}
            loadedFileName={loadedFileName}
          />

          <ResponsePanel
            analyzeResult={analyzeResult}
            rawText={text}
            instruction={instruction}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onNotify={addToast}
            onRehydrateExternal={rehydrateExternal}
            sessionEntities={sessionEntities}
            vaultEntries={vaultStats?.entries ?? 0}
          />
        </div>

        <StatStrip
          sanitizeResult={sanitizeResult}
          vaultStats={vaultStats}
          onViewOutboundJson={handleViewOutboundJson}
          onExportCertificate={downloadComplianceReport}
        />

        <AuditLog
          rows={auditRows}
          total={auditTotal}
          onRefresh={refreshAudit}
          onExportAudit={downloadComplianceReport}
          onPurge={purge}
        />

        <footer className="mt-8 pb-4 text-center text-xs text-dim">
          PromptVault never stores, logs, or transmits your raw data. Mapping lives in RAM and dies in 30 minutes.
        </footer>
      </main>

      <SecurityProofModal
        open={securityModalOpen}
        result={selfTestResult}
        loading={selfTestLoading}
        onRerun={triggerSelfTest}
        onClose={() => setSecurityModalOpen(false)}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
