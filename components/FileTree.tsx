'use client'

import { useState } from 'react'
import type { RepoFile } from '@/types'

const LANG_COLORS: Record<string, string> = {
  TypeScript: 'bg-blue-100 text-blue-700',
  JavaScript: 'bg-yellow-100 text-yellow-700',
  Python: 'bg-green-100 text-green-700',
  Go: 'bg-cyan-100 text-cyan-700',
  Rust: 'bg-orange-100 text-orange-700',
  Java: 'bg-red-100 text-red-700',
  CSS: 'bg-pink-100 text-pink-700',
  HTML: 'bg-orange-100 text-orange-700',
  JSON: 'bg-gray-100 text-gray-700',
  Markdown: 'bg-gray-100 text-gray-600',
}

interface TreeNode {
  name: string
  path: string
  type: 'file' | 'dir'
  children: TreeNode[]
  file?: RepoFile
}

function buildTree(files: RepoFile[]): TreeNode[] {
  const root: TreeNode = { name: '', path: '', type: 'dir', children: [] }
  for (const file of files) {
    const parts = file.path.split('/')
    let node = root
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]
      const isLast = i === parts.length - 1
      let child = node.children.find((c) => c.name === part)
      if (!child) {
        child = { name: part, path: parts.slice(0, i + 1).join('/'), type: isLast ? 'file' : 'dir', children: [], file: isLast ? file : undefined }
        node.children.push(child)
      }
      node = child
    }
  }
  return root.children
}

function TreeNodeComponent({ node, depth = 0, selected, onSelect }: {
  node: TreeNode
  depth?: number
  selected: string | null
  onSelect: (path: string) => void
}) {
  const [open, setOpen] = useState(depth < 2)
  const isSelected = node.path === selected
  const langColor = node.file ? (LANG_COLORS[node.file.language] ?? 'bg-gray-100 text-gray-600') : ''

  if (node.type === 'dir') {
    return (
      <div>
        <button
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-1 rounded px-2 py-1 text-left text-sm text-gray-700 hover:bg-gray-100"
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          <span className="text-xs">{open ? '▼' : '▶'}</span>
          <span className="text-gray-400">📂</span>
          <span className="font-medium truncate">{node.name}</span>
        </button>
        {open && node.children.map((child) => (
          <TreeNodeComponent key={child.path} node={child} depth={depth + 1} selected={selected} onSelect={onSelect} />
        ))}
      </div>
    )
  }

  return (
    <button
      onClick={() => onSelect(node.path)}
      className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-gray-100 ${isSelected ? 'bg-blue-50 text-blue-700' : 'text-gray-700'}`}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
    >
      <span className="text-gray-400 shrink-0">📄</span>
      <span className="truncate flex-1">{node.name}</span>
      {node.file && (
        <span className={`text-xs px-1.5 py-0.5 rounded shrink-0 ${langColor}`}>
          {node.file.language.slice(0, 3)}
        </span>
      )}
    </button>
  )
}

interface FileTreeProps {
  files: RepoFile[]
  selected: string | null
  onSelect: (path: string) => void
}

export function FileTree({ files, selected, onSelect }: FileTreeProps) {
  const tree = buildTree(files)
  return (
    <div className="overflow-y-auto">
      {tree.map((node) => (
        <TreeNodeComponent key={node.path} node={node} selected={selected} onSelect={onSelect} />
      ))}
    </div>
  )
}
