(() => {
  if (document.getElementById('pv-ext-bar')) return

  const CANDIDATE_RE =
    /(\[\[|SHADOW|shadow-|mock-db|555-019-|999-00-|4111-1111-1111-|10\.255\.)/i

  function findPromptInput() {
    const selectors = [
      '#prompt-textarea',
      'div[contenteditable="true"].ProseMirror',
      'rich-textarea div[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]',
      'textarea'
    ]
    for (const sel of selectors) {
      const el = document.querySelector(sel)
      if (el && el.offsetParent !== null) return el
    }
    return null
  }

  function readInputText(el) {
    if (!el) return ''
    return el.tagName === 'TEXTAREA' ? el.value : el.innerText || el.textContent || ''
  }

  function writeInputText(el, nextText) {
    if (!el) return
    el.focus()
    if (el.tagName === 'TEXTAREA') {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      )?.set
      if (setter) setter.call(el, nextText)
      else el.value = nextText
      el.dispatchEvent(new Event('input', { bubbles: true }))
      return
    }
    const sel = window.getSelection()
    const range = document.createRange()
    range.selectNodeContents(el)
    sel.removeAllRanges()
    sel.addRange(range)
    document.execCommand('insertText', false, nextText)
    el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
  }

  function collectAssistantBlocks() {
    const selectors = [
      '[data-message-author-role="assistant"] .markdown',
      '[data-message-author-role="assistant"]',
      'article[data-testid^="conversation-turn-"]',
      '.font-claude-response',
      '.standard-markdown',
      'model-response .markdown',
      'message-content',
      '.model-response-text'
    ]
    for (const sel of selectors) {
      const nodes = Array.from(document.querySelectorAll(sel))
      if (nodes.length > 0) return nodes
    }
    const fallback = document.querySelector('main') || document.body
    return fallback ? [fallback] : []
  }

  function isEditableOrExtension(node) {
    let cur = node.nodeType === Node.TEXT_NODE ? node.parentElement : node
    while (cur) {
      if (
        cur.id === 'pv-ext-bar' ||
        cur.id === 'pv-ext-toast' ||
        cur.tagName === 'TEXTAREA' ||
        cur.tagName === 'INPUT' ||
        cur.tagName === 'SCRIPT' ||
        cur.tagName === 'STYLE' ||
        cur.isContentEditable
      ) {
        return true
      }
      cur = cur.parentElement
    }
    return false
  }

  function showToast(text, isError = false) {
    let toast = document.getElementById('pv-ext-toast')
    if (!toast) {
      toast = document.createElement('div')
      toast.id = 'pv-ext-toast'
      document.body.appendChild(toast)
    }
    toast.textContent = text
    toast.className = isError ? 'pv-toast pv-toast-err' : 'pv-toast'
    clearTimeout(toast._timer)
    toast._timer = setTimeout(() => toast.remove(), 3500)
  }

  const bar = document.createElement('div')
  bar.id = 'pv-ext-bar'

  const maskBtn = document.createElement('button')
  maskBtn.type = 'button'
  maskBtn.className = 'pv-btn pv-btn-primary'
  maskBtn.textContent = 'Mask Prompt'

  const restoreBtn = document.createElement('button')
  restoreBtn.type = 'button'
  restoreBtn.className = 'pv-btn'
  restoreBtn.textContent = 'Restore Replies'

  bar.appendChild(maskBtn)
  bar.appendChild(restoreBtn)
  document.body.appendChild(bar)

  maskBtn.addEventListener('click', async () => {
    const inputEl = findPromptInput()
    const raw = readInputText(inputEl)
    if (!raw.trim()) {
      showToast('Prompt input is empty', true)
      return
    }
    maskBtn.disabled = true
    maskBtn.textContent = 'Masking...'
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'MASK', text: raw })
      if (!resp?.ok) throw new Error(resp?.error || 'Masking failed')
      writeInputText(inputEl, resp.data.sanitized_text)
      const count = resp.data.entities?.length ?? 0
      showToast(`Masked ${count} entities (0 real bytes sent)`)
    } catch (err) {
      showToast(err.message, true)
    } finally {
      maskBtn.disabled = false
      maskBtn.textContent = 'Mask Prompt'
    }
  })

  restoreBtn.addEventListener('click', async () => {
    const blocks = collectAssistantBlocks()
    if (blocks.length === 0) {
      showToast('No replies found on page', true)
      return
    }
    restoreBtn.disabled = true
    restoreBtn.textContent = 'Restoring...'
    let totalReplaced = 0
    try {
      const BATCH = 10
      for (let i = 0; i < blocks.length; i += BATCH) {
        const slice = blocks.slice(i, i + BATCH)
        for (const block of slice) {
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
          const textNodes = []
          let node = walker.nextNode()
          while (node) {
            if (
              node.nodeValue &&
              CANDIDATE_RE.test(node.nodeValue) &&
              !isEditableOrExtension(node)
            ) {
              textNodes.push(node)
            }
            node = walker.nextNode()
          }
          for (const tNode of textNodes) {
            const resp = await chrome.runtime.sendMessage({
              type: 'REHYDRATE',
              text: tNode.nodeValue
            })
            if (resp?.ok && resp.data.rehydration?.replaced > 0) {
              tNode.nodeValue = resp.data.restored_text
              totalReplaced += resp.data.rehydration.replaced
            }
          }

          // Fallback for syntax-highlighted code blocks where tokens span multiple elements
          const codeEls = block.querySelectorAll('code, pre')
          for (const codeEl of codeEls) {
            if (isEditableOrExtension(codeEl)) continue
            const rawCode = codeEl.textContent || ''
            if (!CANDIDATE_RE.test(rawCode)) continue
            const resp = await chrome.runtime.sendMessage({
              type: 'REHYDRATE',
              text: rawCode
            })
            if (resp?.ok && resp.data.rehydration?.replaced > 0) {
              codeEl.textContent = resp.data.restored_text
              totalReplaced += resp.data.rehydration.replaced
            }
          }
        }
        await new Promise((r) => requestAnimationFrame(r))
      }
      showToast(
        totalReplaced > 0
          ? `Restored ${totalReplaced} values locally`
          : 'No active session tokens found in replies',
        totalReplaced === 0
      )
    } catch (err) {
      showToast(err.message, true)
    } finally {
      restoreBtn.disabled = false
      restoreBtn.textContent = 'Restore Replies'
    }
  })
})()
