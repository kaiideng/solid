import { createStore, createSignal } from 'solid-js'
import { v4 as uuidv4 } from 'uuid'

interface Node {
  id: string
  type: string
  label: string
  x: number
  y: number
  config: Record<string, any>
}

interface Connection {
  sourceId: string
  targetId: string
}

interface UserTrail {
  id: string
  userId: string
  x: number
  y: number
  opacity: number
}

interface RuleStore {
  nodes: Node[]
  connections: Connection[]
  userTrails: UserTrail[]
  currentVersion: string
  branches: string[]
}

export const useRuleStore = () => {
  const [rules, setRules] = createStore<RuleStore>({
    nodes: [],
    connections: [],
    userTrails: [],
    currentVersion: 'v1.0.0',
    branches: ['main']
  })
  
  // 添加节点
  const addNode = (type: string, position: { x: number, y: number }): Node => {
    const newNode: Node = {
      id: uuidv4(),
      type,
      label: `${type}节点`,
      x: position.x,
      y: position.y,
      config: {}
    }
    
    setRules('nodes', [...rules.nodes, newNode])
    return newNode
  }
  
  // 更新节点位置
  const updateNodePosition = (nodeId: string, position: { x: number, y: number }) => {
    const nodeIndex = rules.nodes.findIndex(n => n.id === nodeId)
    if (nodeIndex !== -1) {
      setRules('nodes', nodeIndex, 'x', position.x)
      setRules('nodes', nodeIndex, 'y', position.y)
    }
  }
  
  // 连接节点
  const connectNodes = (sourceId: string, targetId: string) => {
    // 检查连接是否已存在
    const exists = rules.connections.some(c => 
      c.sourceId === sourceId && c.targetId === targetId
    )
    
    if (!exists && sourceId !== targetId) {
      const newConnection: Connection = {
        sourceId,
        targetId
      }
      setRules('connections', [...rules.connections, newConnection])
    }
  }
  
  // 删除节点
  const deleteNode = (nodeId: string) => {
    setRules('nodes', rules.nodes.filter(n => n.id !== nodeId))
    // 同时删除相关的连接
    setRules('connections', rules.connections.filter(c => 
      c.sourceId !== nodeId && c.targetId !== nodeId
    ))
  }
  
  // 更新节点配置
  const updateNodeConfig = (nodeId: string, config: Record<string, any>) => {
    const nodeIndex = rules.nodes.findIndex(n => n.id === nodeId)
    if (nodeIndex !== -1) {
      setRules('nodes', nodeIndex, 'config', { ...rules.nodes[nodeIndex].config, ...config })
    }
  }
  
  // 添加用户轨迹
  const addUserTrail = (userId: string, position: { x: number, y: number }) => {
    const newTrail: UserTrail = {
      id: uuidv4(),
      userId,
      x: position.x,
      y: position.y,
      opacity: 1
    }
    
    setRules('userTrails', [...rules.userTrails, newTrail])
    
    // 3秒后淡出轨迹
    setTimeout(() => {
      const trailIndex = rules.userTrails.findIndex(t => t.id === newTrail.id)
      if (trailIndex !== -1) {
        setRules('userTrails', trailIndex, 'opacity', 0)
        // 完全淡出后移除
        setTimeout(() => {
          setRules('userTrails', rules.userTrails.filter(t => t.id !== newTrail.id))
        }, 500)
      }
    }, 3000)
  }
  
  // 加载规则
  const loadRules = (newRules: RuleStore) => {
    setRules(newRules)
  }
  
  // 创建新分支
  const createBranch = (branchName: string) => {
    if (!rules.branches.includes(branchName)) {
      setRules('branches', [...rules.branches, branchName])
    }
  }
  
  return {
    rules,
    setRules: loadRules,
    addNode,
    updateNodePosition,
    connectNodes,
    deleteNode,
    updateNodeConfig,
    addUserTrail,
    createBranch
  }
}