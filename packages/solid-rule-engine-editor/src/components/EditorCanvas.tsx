import { createEffect, onMount, useRef } from 'solid-js'
import { useRuleStore } from '../stores/ruleStore'
import { useCollaborationStore } from '../stores/collaborationStore'
import { useUserStore } from '../stores/userStore'
import RuleNode from './nodes/RuleNode'
import ConnectionLine from './edges/ConnectionLine'
import * as d3 from 'd3'

interface Point {
  x: number
  y: number
}

const EditorCanvas = () => {
  const canvasRef = useRef<HTMLDivElement>(null)
  const { rules, addNode, updateNodePosition, connectNodes } = useRuleStore()
  const { broadcastNodeMove, broadcastNodeAdd, broadcastNodeConnect } = useCollaborationStore()
  const { currentUser } = useUserStore()
  
  let dragSubject: any = null
  let dragStartPos: Point = { x: 0, y: 0 }
  let previewLine: SVGLineElement | null = null
  
  onMount(() => {
    if (!canvasRef.current) return
    
    // 初始化D3拖拽行为
    const drag = d3.drag()
      .on('start', dragStarted)
      .on('drag', dragged)
      .on('end', dragEnded)
    
    // 应用拖拽行为到节点
    drag(d3.selectAll('.rule-node'))
    
    // 监听画布点击事件（用于连接节点）
    canvasRef.current.addEventListener('click', handleCanvasClick)
  })
  
  const dragStarted = (event: any, d: any) => {
    if (!d) return
    dragSubject = d
    dragStartPos = { x: event.x, y: event.y }
    event.sourceEvent.stopPropagation()
  }
  
  const dragged = (event: any, d: any) => {
    if (!d || !dragSubject) return
    
    const newX = d.x + (event.x - dragStartPos.x)
    const newY = d.y + (event.y - dragStartPos.y)
    
    updateNodePosition(d.id, { x: newX, y: newY })
    dragStartPos = { x: event.x, y: event.y }
    
    // 广播节点移动事件
    broadcastNodeMove({
      nodeId: d.id,
      position: { x: newX, y: newY },
      userId: currentUser().id
    })
  }
  
  const dragEnded = () => {
    dragSubject = null
  }
  
  const handleCanvasClick = () => {
    // 清除预览线
    if (previewLine) {
      previewLine.remove()
      previewLine = null
    }
  }
  
  // 处理节点添加
  const handleNodeAdd = (type: string, position: Point) => {
    const newNode = addNode(type, position)
    broadcastNodeAdd({
      node: newNode,
      userId: currentUser().id
    })
  }
  
  // 处理节点连接
  const handleNodeConnect = (sourceId: string, targetId: string) => {
    connectNodes(sourceId, targetId)
    broadcastNodeConnect({
      sourceId,
      targetId,
      userId: currentUser().id
    })
  }

  return (
    <div className="editor-canvas" ref={canvasRef}>
      {/* 渲染规则节点 */}
      {rules.nodes.map(node => (
        <RuleNode
          key={node.id}
          node={node}
          onConnect={handleNodeConnect}
        />
      ))}
      
      {/* 渲染连接线 */}
      {rules.connections.map(connection => (
        <ConnectionLine
          key={`${connection.sourceId}-${connection.targetId}`}
          connection={connection}
          nodes={rules.nodes}
        />
      ))}
      
      {/* 用户操作轨迹指示器 */}
      {rules.userTrails.map(trail => (
        <div
          key={trail.id}
          className={`user-trail user-${trail.userId}`}
          style={{
            left: trail.x,
            top: trail.y,
            opacity: trail.opacity,
            transition: 'opacity 0.5s'
          }}
        />
      ))}
    </div>
  )
}

export default EditorCanvas