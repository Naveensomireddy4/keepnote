import React, { useMemo, useRef, useState, useEffect } from 'react'
import DOMPurify from 'dompurify'
import Tree from './components/Tree.jsx'
import { buildTreeFromPaths } from './utils/buildTree.js'
import { readZip, renderHTMLFromZipPath } from './utils/zip.js'

export default function App() {
  const [tree, setTree] = useState([])
  const [htmlPaths, setHtmlPaths] = useState([])
  const [fileMap, setFileMap] = useState(null)
  const [active, setActive] = useState(null) // { path, title, html }
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('Ready')
  const iframeRef = useRef(null)
  const liveBlobUrls = useRef([])

  // Clear blob URLs on unmount
  useEffect(() => () => {
    for (const url of liveBlobUrls.current) URL.revokeObjectURL(url)
    liveBlobUrls.current = []
  }, [])

  async function onUploadZip(ev) {
    const file = ev.target.files?.[0]
    if (!file) return
    setStatus('Reading ZIP…')
    try {
      const { htmlPaths, fileMap } = await readZip(file)
      setHtmlPaths(htmlPaths)
      setFileMap(fileMap)
      setTree(buildTreeFromPaths(htmlPaths))
      setStatus(`Loaded ${htmlPaths.length} HTML files`)
      setActive(null)
    } catch (e) {
      console.error(e)
      setStatus('Failed to read ZIP')
    } finally {
      ev.target.value = ''
    }
  }

  async function openNode(node) {
    if (node.type !== 'file') return
    if (!fileMap) return
    setStatus('Rendering…')
    try {
      // Revoke old blob URLs
      for (const url of liveBlobUrls.current) URL.revokeObjectURL(url)
      liveBlobUrls.current = []

      const html = await renderHTMLFromZipPath(fileMap, node.path, liveBlobUrls)
      const safe = DOMPurify.sanitize(html, { ADD_TAGS: ['iframe'], ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'srcdoc', 'target', 'rel', 'data-local'] })
      setActive({ path: node.path, title: node.path.split('/').pop(), html: safe })
      setStatus('')
    } catch (e) {
      console.error(e)
      setStatus('Failed to render')
    }
  }

  // Intercept in-iframe clicks to navigate between local HTML files
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe) return
    function onLoad() {
      try {
        const doc = iframe.contentDocument
        if (!doc) return
        doc.addEventListener('click', (ev) => {
          const a = ev.target.closest && ev.target.closest('a[data-local]')
          if (a) {
            ev.preventDefault()
            const p = a.getAttribute('data-local')
            const node = { type: 'file', path: p, name: p.split('/').pop() }
            openNode(node)
          }
        })
      } catch {}
    }
    iframe.addEventListener('load', onLoad)
    return () => iframe.removeEventListener('load', onLoad)
  }, [htmlPaths, fileMap])

  const filteredTree = useMemo(() => {
    if (!search.trim()) return tree
    // simple filter done in Tree component too; this keeps structure intact
    return tree
  }, [tree, search])

  return (
    <div className="app">
      <header>
        <div className="brand">KeepNote Viewer</div>
        <div className="spacer" />
        <input id="zip" type="file" accept=".zip" style={{ display: 'none' }} onChange={onUploadZip} />
        <button className="btn ghost" onClick={() => document.getElementById('zip').click()}>Import ZIP</button>
      </header>

      <aside className="sidebar">
        <input
          className="search"
          placeholder="Search files…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <div className="hint" style={{ marginTop: 6 }}>Tip: Import your KeepNote export ZIP</div>
        <Tree data={filteredTree} onOpen={openNode} activePath={active?.path} q={search} />
      </aside>

      <main className="main">
        <div className="toolbar">
          <div style={{ fontWeight: 600 }}>{active?.title || 'No note selected'}</div>
          <div className="spacer" />
          <div className="hint">{status}</div>
        </div>
        {active?.html ? (
          <iframe
            ref={iframeRef}
            className="viewer"
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={active.html}
            title="note"
          />
        ) : (
          <div className="empty">Import your KeepNote ZIP and click a file in the sidebar to view it.</div>
        )}
      </main>
    </div>
  )
}
