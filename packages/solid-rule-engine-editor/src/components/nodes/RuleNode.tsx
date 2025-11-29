import { createEffect, useRef } from 'solid-js'
import { v4 as uuidv4 } from 'uuid'

interface Node {
  id: string
  type: string
  label: string
  x: number
  y: number
  config: Record<string, any>
}

interface RuleNodeProps {
  node: Node
  onConnect: (sourceId: string, targetId: string) => void
}

const RuleNode = (props: RuleNodeProps) => {
  const { node, onConnect } = props
  const nodeRef = useRef<HTMLDivElement>(null)
  const inputPortRef = useRef<HTMLDivElement>(null)
  const outputPortRef = useRef<HTMLDivElement>(null)
  
  let isDragging = false
  let dragStart: { x: number; y: number } = { x: 0, y: 0 }
  let previewLine: SVGLineElement | null = null
  let connectionSource: string | null = null
  
  createEffect(() => {
    if (nodeRef.current) {
      nodeRef.current.style.left = `${node.x}px`
      nodeRef.current.style.top = `${node.y}px`
    }
  })
  
  const handleMouseDown = (e: MouseEvent) => {
    isDragging = true
    dragStart = { x: e.clientX, y: e.clientY }
  }
  
  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return
    // 拖拽逻辑已在EditorCanvas中处理
  }
  
  const handleMouseUp = () => {
    isDragging = false
  }
  
  const handlePortMouseDown = (e: MouseEvent, portType: 'input' | 'output') => {
    e.stopPropagation()
    connectionSource = node.id
    
    // 创建预览连接线
    const svg = document.querySelector('.connection-svg') || document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    if (!document.body.contains(svg)) {
      svg.classList.add('connection-svg')
      svg.style.position = 'fixed'
      svg.style.top = '0'
      svg.style.left = '0'
      svg.style.width = '100%'
      svg.style.height = '100%'
      svg.style.pointerEvents = 'none'
      document.body.appendChild(svg)
    }
    
    previewLine = document.createElementNS('http://www.w3.org/2000/svg', 'line')
    previewLine.setAttribute('stroke', '#666')
    previewLine.setAttribute('stroke-width', '2')
    previewLine.setAttribute('stroke-dasharray', '5,5')
    svg.appendChild(previewLine)
    
    // 开始连接拖动
    const updatePreviewLine = (e: MouseEvent) => {
      if (!previewLine) return
      
      const portRect = portType === 'input' ? inputPortRef.current?.getBoundingClientRect() : outputPortRef.current?.getBoundingClientRect()
      if (!portRect) return
      
      const startX = portRect.left + portRect.width / 2
      const startY = portRect.top + portRect.height / 2
      
      previewLine.setAttribute('x1', startX.toString())
      previewLine.setAttribute('y1', startY.toString())
      previewLine.setAttribute('x2', e.clientX.toString())
      previewLine.setAttribute('y2', e.clientY.toString())
    }
    
    const handleMouseUp = (e: MouseEvent) => {
      // 检查是否连接到其他节点的端口
      const targetElement = e.target as HTMLElement
      const targetPort = targetElement.closest('.node-port')
      
      if (targetPort && connectionSource && connectionSource !== node.id) {
        const targetNodeId = targetPort.closest('.rule-node')?.getAttribute('data-node-id')
        if (targetNodeId) {
          onConnect(connectionSource, targetNodeId)
        }
      }
      
      // 清理
      document.removeEventListener('mousemove', updatePreviewLine)
      document.removeEventListener('mouseup', handleMouseUp)
      if (previewLine && svg.contains(previewLine)) {
        svg.removeChild(previewLine)
      }
      previewLine = null
      connectionSource = null
    }
    
    document.addEventListener('mousemove', updatePreviewLine)
    document.addEventListener('mouseup', handleMouseUp)
  }
  
  return (
    <div
      ref={nodeRef}
      className={`rule-node node-${node.type}`}
      data-node-id={node.id}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      style={{
        position: 'absolute',
        width: '200px',
        padding: '15px',
        backgroundColor: '#f0f0f0',
        border: '2px solid #3498db',
        borderRadius: '8px',
        cursor: 'move',
        userSelect: 'none'
      }}
    >
      <div className="node-header">
        <h3>{node.label}</h3>
        <span className="node-type">{node.type}</span>
      </div>
      
      <div className="node-ports">
        <div
          ref={inputPortRef}
          className="node-port node-input-port"
          onMouseDown={(e) => handlePortMouseDown(e, 'input')}
          style={{
            position: 'absolute',
            left: '-10px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '20px',
            height: '20px',
            backgroundColor: '#2ecc71',
            borderRadius: '50%',
            cursor: 'crosshair'
          }}
        />
        
        <div
          ref={outputPortRef}
          className="node-port node-output-port"
          onMouseDown={(e) => handlePortMouseDown(e, 'output')}
          style={{
            position: 'absolute',
            right: '-10px',
            top: '50%',
            transform: 'translateY(-50%)',
            width: '20px',
            height: '20px',
            backgroundColor: '#e74c3c',
            borderRadius: '50%',
            cursor: 'crosshair'
          }}
        />
      </div>
      
      <div className="node-config">
        {/* 根据节点类型显示不同的配置选项 */}
        {node.type === 'condition' && (
          <div className="condition-config">
            <select value={node.config.operator || '=='}>
              <option value="==">等于</option>
              <option value="!=">不等于</option>
              <option value=">">大于</option>
              <option value="<">小于</option>
              <option value=">=">大于等于</option>
              <option value="<=">小于等于</option>
            </select>
          </div>
        )}
      </div>
    </div>
  )
}

export default RuleNode