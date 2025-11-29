import { createEffect, useRef } from 'solid-js'

interface Node {
  id: string
  x: number
  y: number
}

interface Connection {
  sourceId: string
  targetId: string
}

interface ConnectionLineProps {
  connection: Connection
  nodes: Node[]
}

const ConnectionLine = (props: ConnectionLineProps) => {
  const { connection, nodes } = props
  const lineRef = useRef<SVGLineElement>(null)
  
  createEffect(() => {
    if (!lineRef.current) return
    
    const sourceNode = nodes.find(node => node.id === connection.sourceId)
    const targetNode = nodes.find(node => node.id === connection.targetId)
    
    if (!sourceNode || !targetNode) return
    
    // 计算连接线的起点和终点（考虑节点大小和端口位置）
    const sourceX = sourceNode.x + 200 // 节点宽度的一半
    const sourceY = sourceNode.y + 50  // 节点高度的一半
    const targetX = targetNode.x
    const targetY = targetNode.y + 50
    
    lineRef.current.setAttribute('x1', sourceX.toString())
    lineRef.current.setAttribute('y1', sourceY.toString())
    lineRef.current.setAttribute('x2', targetX.toString())
    lineRef.current.setAttribute('y2', targetY.toString())
  })
  
  return (
    <svg className="connection-svg" style={{
      position: 'absolute',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: 1
    }}>
      <line
        ref={lineRef}
        stroke="#666"
        strokeWidth="2"
        strokeDasharray="0"
        markerEnd="url(#arrowhead)"
      />
    </svg>
  )
}

export default ConnectionLine