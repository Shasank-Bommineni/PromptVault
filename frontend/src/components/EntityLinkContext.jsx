import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react'
import { formatEntityLabel, maskSecretPreview } from '../lib/highlight.js'

const PANEL_IDS = ['panel-raw-input', 'panel-sanitized', 'panel-response']

const EntityLinkContext = createContext({
  hoveredEntityId: null,
  pinnedEntityId: null,
  isEntityActive: () => false,
  onEntityHover: () => {},
  onEntityMove: () => {},
  onEntityLeave: () => {},
  onEntityClick: () => {},
  clearPinned: () => {}
})

export function useEntityLink() {
  return useContext(EntityLinkContext)
}

function buildEntityMetaMap(entities, composedLocal, occurrencesByPlaceholder) {
  const map = new Map()
  for (const ent of entities || []) {
    if (!ent?.placeholder || map.has(ent.placeholder)) continue
    let maskedOriginal = '••••'
    if (
      composedLocal &&
      typeof ent.start === 'number' &&
      typeof ent.end === 'number' &&
      ent.end <= composedLocal.length
    ) {
      const original = composedLocal.slice(ent.start, ent.end)
      if (original) {
        maskedOriginal = maskSecretPreview(original)
      }
    }
    map.set(ent.placeholder, {
      entityId: ent.placeholder,
      entityType: ent.entity_type,
      maskedOriginal,
      fakeValue: ent.placeholder,
      count: occurrencesByPlaceholder?.get(ent.placeholder) || 1
    })
  }
  return map
}

function EntityHoverCard({ meta, x, y }) {
  if (!meta) return null

  const cardWidth = 280
  const cardHeight = 96
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800

  const left = Math.max(8, Math.min(x + 12, vw - cardWidth - 8))
  const top =
    y + 16 + cardHeight > vh
      ? Math.max(8, y - cardHeight - 10)
      : Math.max(8, y + 16)

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ left: `${left}px`, top: `${top}px` }}
      className="fixed z-50 pointer-events-none w-[280px] rounded-[6px] bg-[var(--panel-raised)] border border-[var(--border-strong)] p-2.5 shadow-[0_1px_0_rgba(0,0,0,0.4)] text-xs space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-sans font-semibold text-[var(--text)] truncate">
          {formatEntityLabel(meta.entityType)}
        </span>
        <span className="font-sans text-[var(--text-muted)] shrink-0 tabular-nums">
          {`appears ${meta.count}×`}
        </span>
      </div>

      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 font-mono text-[12px] leading-snug">
        <span className="font-sans text-[var(--text-muted)]">Original</span>
        <span className="text-[var(--text)] truncate">{meta.maskedOriginal}</span>
        <span className="font-sans text-[var(--text-muted)]">Masked</span>
        <span className="text-[var(--amber)] truncate">{meta.fakeValue}</span>
      </div>
    </div>
  )
}

export function EntityLinkProvider({
  entities,
  composedLocal,
  occurrencesByPlaceholder,
  children
}) {
  const [hovered, setHovered] = useState(null)
  const [pinnedEntityId, setPinnedEntityId] = useState(null)

  const entityMetaMap = useMemo(
    () => buildEntityMetaMap(entities, composedLocal, occurrencesByPlaceholder),
    [entities, composedLocal, occurrencesByPlaceholder]
  )

  useEffect(() => {
    if (pinnedEntityId && !entityMetaMap.has(pinnedEntityId)) {
      setPinnedEntityId(null)
    }
    if (hovered?.id && !entityMetaMap.has(hovered.id)) {
      setHovered(null)
    }
  }, [pinnedEntityId, hovered, entityMetaMap])

  useEffect(() => {
    if (!pinnedEntityId) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPinnedEntityId(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [pinnedEntityId])

  const onEntityHover = useCallback((entityId, clientX, clientY) => {
    if (!entityId) return
    setHovered({ id: entityId, x: clientX, y: clientY })
  }, [])

  const onEntityMove = useCallback((entityId, clientX, clientY) => {
    if (!entityId) return
    setHovered((prev) =>
      prev && prev.id === entityId
        ? { id: entityId, x: clientX, y: clientY }
        : { id: entityId, x: clientX, y: clientY }
    )
  }, [])

  const onEntityLeave = useCallback((entityId) => {
    setHovered((prev) => (!prev || (entityId && prev.id !== entityId) ? prev : null))
  }, [])

  const onEntityClick = useCallback((entityId, sourcePanelId) => {
    if (!entityId) return
    setPinnedEntityId(entityId)

    const selector = `mark[data-entity-id="${CSS.escape(entityId)}"]`
    for (const panelId of PANEL_IDS) {
      if (panelId === sourcePanelId) continue
      const panelEl = document.getElementById(panelId)
      const targetMark = panelEl?.querySelector(selector)
      if (targetMark) {
        targetMark.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }
  }, [])

  const clearPinned = useCallback(() => {
    setPinnedEntityId(null)
  }, [])

  const isEntityActive = useCallback(
    (entityId) =>
      Boolean(entityId) &&
      (hovered?.id === entityId || pinnedEntityId === entityId),
    [hovered, pinnedEntityId]
  )

  const value = useMemo(
    () => ({
      hoveredEntityId: hovered?.id || null,
      pinnedEntityId,
      isEntityActive,
      onEntityHover,
      onEntityMove,
      onEntityLeave,
      onEntityClick,
      clearPinned
    }),
    [
      hovered,
      pinnedEntityId,
      isEntityActive,
      onEntityHover,
      onEntityMove,
      onEntityLeave,
      onEntityClick,
      clearPinned
    ]
  )

  const hoveredMeta = hovered?.id ? entityMetaMap.get(hovered.id) : null

  return (
    <EntityLinkContext.Provider value={value}>
      {children}
      {hovered && hoveredMeta && (
        <EntityHoverCard meta={hoveredMeta} x={hovered.x} y={hovered.y} />
      )}
    </EntityLinkContext.Provider>
  )
}
