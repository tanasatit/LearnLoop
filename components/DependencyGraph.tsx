'use client'

import { useCallback, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeMouseHandler,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { DependencyEdge, RepoFile } from '@/types'

interface DependencyGraphProps {
  files: RepoFile[]
  edges: DependencyEdge[]
  selectedFile: string | null
  onSelectFile: (path: string) => void
}

function layoutNodes(files: RepoFile[], depEdges: DependencyEdge[]): { nodes: Node[]; edges: Edge[] } {
  const COLS = Math.max(1, Math.ceil(Math.sqrt(files.length)))
  const X_GAP = 220
  const Y_GAP = 80

  const nodes: Node[] = files.map((f, i) => ({
    id: f.path,
    position: { x: (i % COLS) * X_GAP, y: Math.floor(i / COLS) * Y_GAP },
    data: { label: f.name },
    style: {
      fontSize: '11px',
      padding: '6px 10px',
      borderRadius: '6px',
      background: '#fff',
      border: '1px solid #e5e7eb',
      maxWidth: '180px',
    },
  }))

  const edges: Edge[] = depEdges.map((e, i) => ({
    id: `e-${i}`,
    source: e.from,
    target: e.to,
    animated: false,
    style: { stroke: '#94a3b8', strokeWidth: 1 },
    markerEnd: { type: 'arrowclosed' as const, color: '#94a3b8' },
  }))

  return { nodes, edges }
}

export function DependencyGraph({ files, edges: depEdges, selectedFile, onSelectFile }: DependencyGraphProps) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => layoutNodes(files, depEdges),
    [files, depEdges]
  )

  const styledNodes = useMemo(
    () =>
      initialNodes.map((n) => ({
        ...n,
        style: {
          ...n.style,
          background: n.id === selectedFile ? '#dbeafe' : '#fff',
          border: n.id === selectedFile ? '2px solid #3b82f6' : '1px solid #e5e7eb',
        },
      })),
    [initialNodes, selectedFile]
  )

  const [nodes, , onNodesChange] = useNodesState(styledNodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges)

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  )

  const onNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => onSelectFile(node.id),
    [onSelectFile]
  )

  if (files.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        No files to display
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        fitView
        attributionPosition="bottom-right"
      >
        <Background color="#f1f5f9" gap={16} />
        <Controls />
        <MiniMap nodeStrokeWidth={3} zoomable pannable />
      </ReactFlow>
    </div>
  )
}
