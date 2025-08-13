import React from 'react'

export default function Tree({ data, onOpen, activePath, q='' }) {
  return <div className="tree">{data.map(node => (
    <TreeNode key={node.path} node={node} onOpen={onOpen} activePath={activePath} q={q} />
  ))}</div>
}

function highlight(text, q) {
  if (!q) return text
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return text
  return (<>
    {text.slice(0, idx)}<mark>{text.slice(idx, idx+q.length)}</mark>{text.slice(idx+q.length)}
  </>)
}

function TreeNode({ node, onOpen, activePath, q }) {
  const [open, setOpen] = React.useState(true)
  const isActive = activePath === node.path
  const isFile = node.type === 'file'

  // hide nodes that don't match query (simple filter)
  const nameMatches = node.name.toLowerCase().includes(q.toLowerCase())
  const anyChildMatches = (node.children || []).some(c => deepMatch(c, q))
  if (q && !nameMatches && !anyChildMatches) return null

  return (
    <div>
      <div className={'node ' + (isActive ? 'active' : '')}
           onClick={() => isFile ? onOpen(node) : setOpen(!open)}>
        <span>{isFile ? '📄' : (open ? '📂' : '📁')}</span>
        <span title={node.path}>{highlight(node.name, q)}</span>
      </div>
      {!isFile && open && node.children?.length > 0 && (
        <div className="children">
          {node.children.map(child => (
            <TreeNode key={child.path} node={child} onOpen={onOpen} activePath={activePath} q={q} />
          ))}
        </div>
      )}
    </div>
  )
}

function deepMatch(node, q) {
  if (node.name.toLowerCase().includes(q.toLowerCase())) return true
  if (!node.children) return false
  return node.children.some(c => deepMatch(c, q))
}
