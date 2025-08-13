import JSZip from 'jszip'

// Load a zip file and return { htmlPaths: string[], fileMap: {path: JSZipObject} }
export async function readZip(file) {
  const buf = await file.arrayBuffer()
  const zip = await JSZip.loadAsync(buf)
  const files = Object.keys(zip.files).filter(p => !zip.files[p].dir)
  const fileMap = {}
  for (const p of files) fileMap[p] = zip.files[p]
  const htmlPaths = files.filter(p => p.toLowerCase().endsWith('.html') || p.toLowerCase().endsWith('.htm'))
  return { htmlPaths, fileMap, zip }
}

export function pathDir(path) {
  const idx = path.lastIndexOf('/')
  return idx === -1 ? '' : path.slice(0, idx)
}

export function normalizePath(baseParts, rel) {
  const parts = [...baseParts]
  for (const seg of rel.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') parts.pop()
    else parts.push(seg)
  }
  return parts.join('/')
}

export async function renderHTMLFromZipPath(fileMap, htmlPath, liveBlobUrls) {
  const htmlFile = fileMap[htmlPath]
  const raw = await htmlFile.async('string')

  const parser = new DOMParser()
  const doc = parser.parseFromString(raw, 'text/html')

  // Inline CSS files in the zip
  const noteDir = pathDir(htmlPath)
  const links = Array.from(doc.querySelectorAll('link[rel="stylesheet"][href]'))
  for (const link of links) {
    const href = link.getAttribute('href')
    const resolved = normalizePath(noteDir ? noteDir.split('/') : [], href)
    const cssFile = fileMap[resolved]
    if (cssFile) {
      const cssText = await cssFile.async('string')
      const style = doc.createElement('style')
      style.textContent = cssText
      link.replaceWith(style)
    }
  }

  // Images → blob URLs
  for (const img of Array.from(doc.querySelectorAll('img[src]'))) {
    const src = img.getAttribute('src') || ''
    if (/^https?:\/\//i.test(src) || src.startsWith('data:')) continue
    const resolved = normalizePath(noteDir ? noteDir.split('/') : [], src)
    const file = fileMap[resolved]
    if (!file) continue
    const blob = await file.async('blob')
    const url = URL.createObjectURL(blob)
    liveBlobUrls.current.push(url)
    img.setAttribute('src', url)
  }

  // Anchor links to local html
  for (const a of Array.from(doc.querySelectorAll('a[href]'))) {
    const href = a.getAttribute('href') || ''
    if (/^https?:\/\//i.test(href)) {
      a.setAttribute('target','_blank')
      a.setAttribute('rel','noopener noreferrer')
      continue
    }
    const resolved = normalizePath(noteDir ? noteDir.split('/') : [], href)
    if (resolved.toLowerCase().endsWith('.html') || resolved.toLowerCase().endsWith('.htm')) {
      a.setAttribute('data-local', resolved)
      a.setAttribute('href', '#')
    }
  }

  if (!doc.querySelector('meta[name="viewport"]')) {
    const meta = doc.createElement('meta')
    meta.setAttribute('name','viewport')
    meta.setAttribute('content','width=device-width, initial-scale=1')
    doc.head.appendChild(meta)
  }

  return '<!doctype html>\n' + doc.documentElement.outerHTML
}
