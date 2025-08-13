export function buildTreeFromPaths(paths) {
  // paths: array of 'a/b/c.html'
  const root = {}
  for (const p of paths) {
    const parts = p.split('/')
    let cur = root
    for (let i=0; i<parts.length; i++) {
      const part = parts[i]
      const isFile = i === parts.length - 1
      if (!cur[part]) {
        cur[part] = { __isFile: isFile }
      }
      cur = cur[part]
    }
  }
  function toArray(node, base=[]) {
    return Object.entries(node).map(([name, value]) => {
      const path = [...base, name].join('/')
      if (value.__isFile) {
        return { type: 'file', name, path }
      } else {
        return { type: 'dir', name, path, children: toArray(value, [...base, name]) }
      }
    }).sort((a,b) => (a.type === b.type ? a.name.localeCompare(b.name) : (a.type === 'dir' ? -1 : 1)))
  }
  return toArray(root)
}
