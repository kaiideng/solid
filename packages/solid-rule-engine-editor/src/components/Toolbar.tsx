import { useRuleStore } from '../stores/ruleStore'

interface NodeType {
  id: string
  label: string
  type: string
}

const nodeTypes: NodeType[] = [
  { id: 'condition', label: '条件节点', type: 'condition' },
  { id: 'action', label: '动作节点', type: 'action' },
  { id: 'start', label: '开始节点', type: 'start' },
  { id: 'end', label: '结束节点', type: 'end' },
  { id: 'and', label: 'AND节点', type: 'logic' },
  { id: 'or', label: 'OR节点', type: 'logic' }
]

const Toolbar = () => {
  const { addNode } = useRuleStore()
  
  const handleDragStart = (e: DragEvent, nodeType: NodeType) => {
    if (e.dataTransfer) {
      e.dataTransfer.setData('application/node-data', JSON.stringify(nodeType))
      e.dataTransfer.effectAllowed = 'copy'
    }
  }
  
  return (
    <div className="toolbar">
      <h3>节点库</h3>
      <div className="node-types">
        {nodeTypes.map(type => (
          <div
            key={type.id}
            className="toolbar-node"
            draggable
            onDragStart={(e) => handleDragStart(e, type)}
          >
            {type.label}
          </div>
        ))}
      </div>
      
      <div className="toolbar-actions">
        <button>保存规则</button>
        <button>导入规则</button>
        <button>导出规则</button>
        <button>撤销</button>
        <button>重做</button>
      </div>
    </div>
  )
}

export default Toolbar