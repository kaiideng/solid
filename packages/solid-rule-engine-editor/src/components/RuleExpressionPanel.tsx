import { createMemo } from 'solid-js'
import { useRuleStore } from '../stores/ruleStore'

const RuleExpressionPanel = () => {
  const { rules } = useRuleStore()
  
  // 实时生成规则表达式
  const ruleExpression = createMemo(() => {
    if (!rules.nodes.length) return '// 暂无规则'
    
    try {
      return generateExpression(rules)
    } catch (error) {
      return `// 表达式生成错误: ${error.message}`
    }
  })
  
  // 生成可执行的JavaScript表达式
  const generateExpression = (ruleData: any): string => {
    let expression = 'function evaluateRule(data) {\n'
    
    // 构建节点映射
    const nodeMap = new Map()
    ruleData.nodes.forEach((node: any) => {
      nodeMap.set(node.id, node)
    })
    
    // 构建连接映射
    const connectionMap = new Map()
    ruleData.connections.forEach((conn: any) => {
      if (!connectionMap.has(conn.sourceId)) {
        connectionMap.set(conn.sourceId, [])
      }
      connectionMap.get(conn.sourceId).push(conn.targetId)
    })
    
    // 生成每个节点的表达式
    ruleData.nodes.forEach((node: any) => {
      switch (node.type) {
        case 'condition':
          const config = node.config || {}
          expression += `  const ${node.id} = `
          if (config.field && config.value !== undefined) {
            expression += `data['${config.field}'] ${config.operator || '=='} ${JSON.stringify(config.value)};\n`
          } else {
            expression += 'true;\n'
          }
          break
          
        case 'and':
          const andConnections = connectionMap.get(node.id) || []
          if (andConnections.length) {
            expression += `  const ${node.id} = ${andConnections.join(' && ')};\n`
          } else {
            expression += `  const ${node.id} = true;\n`
          }
          break
          
        case 'or':
          const orConnections = connectionMap.get(node.id) || []
          if (orConnections.length) {
            expression += `  const ${node.id} = ${orConnections.join(' || ')};\n`
          } else {
            expression += `  const ${node.id} = true;\n`
          }
          break
          
        case 'action':
          expression += `  // 动作节点: ${node.label}\n`
          break
      }
    })
    
    // 找出开始节点并返回结果
    const startNode = ruleData.nodes.find((n: any) => n.type === 'start')
    if (startNode && connectionMap.has(startNode.id)) {
      const startConnections = connectionMap.get(startNode.id)
      expression += `  \n  return ${startConnections.join(' && ')};\n`
    } else {
      expression += '  \n  return true;\n'
    }
    
    expression += '}'
    return expression
  }
  
  // 规则统计信息
  const ruleStats = createMemo(() => {
    return {
      nodeCount: rules.nodes.length,
      connectionCount: rules.connections.length,
      conditionCount: rules.nodes.filter((n: any) => n.type === 'condition').length,
      actionCount: rules.nodes.filter((n: any) => n.type === 'action').length
    }
  })
  
  return (
    <div className="rule-expression-panel">
      <div className="panel-header">
        <h3>规则表达式</h3>
        <div className="rule-stats">
          <span>节点: {ruleStats().nodeCount}</span>
          <span>连接: {ruleStats().connectionCount}</span>
          <span>条件: {ruleStats().conditionCount}</span>
          <span>动作: {ruleStats().actionCount}</span>
        </div>
      </div>
      
      <div className="expression-container">
        <pre className="rule-expression">
          <code>{ruleExpression()}</code>
        </pre>
      </div>
      
      <div className="panel-actions">
        <button>测试表达式</button>
        <button>复制表达式</button>
        <button>优化规则</button>
      </div>
    </div>
  )
}

export default RuleExpressionPanel