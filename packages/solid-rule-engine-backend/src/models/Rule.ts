import mongoose, { Schema, Document, Types } from 'mongoose'

interface Node {
  id: string
  type: string
  label: string
  x: number
  y: number
  config: Record<string, any>
}

interface Connection {
  id: string
  sourceId: string
  targetId: string
  type: 'conditional' | 'action' | 'default'
}

interface RuleDocument extends Document {
  name: string
  description: string
  nodes: Node[]
  connections: Connection[]
  expression: string
  createdBy: Types.ObjectId
  createdAt: Date
  updatedAt: Date
  isActive: boolean
  tags: string[]
  branches: string[]
  currentBranch: string
  metadata: Record<string, any>
}

const NodeSchema = new Schema<Node>({
  id: { type: String, required: true },
  type: { type: String, required: true },
  label: { type: String, required: true },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  config: { type: Schema.Types.Mixed, default: {} }
})

const ConnectionSchema = new Schema<Connection>({
  id: { type: String, required: true },
  sourceId: { type: String, required: true },
  targetId: { type: String, required: true },
  type: { type: String, enum: ['conditional', 'action', 'default'], default: 'default' }
})

const RuleSchema = new Schema<RuleDocument>({
  name: {
    type: String,
    required: true,
    trim: true,
    index: true
  },
  description: {
    type: String,
    trim: true
  },
  nodes: [NodeSchema],
  connections: [ConnectionSchema],
  expression: {
    type: String,
    default: ''
  },
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tags: [
    {
      type: String,
      trim: true
    }
  ],
  branches: [
    {
      type: String,
      trim: true
    }
  ],
  currentBranch: {
    type: String,
    default: 'main'
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: {}
  }
})

// 索引优化
RuleSchema.index({ createdBy: 1, isActive: 1 })
RuleSchema.index({ tags: 1 })
RuleSchema.index({ updatedAt: -1 })

// 中间件 - 自动更新updatedAt
RuleSchema.pre<RuleDocument>('save', function(next) {
  this.updatedAt = new Date()
  next()
})

// 虚拟属性 - 计算节点和连接数量
RuleSchema.virtual('nodeCount').get(function() {
  return this.nodes.length
})

RuleSchema.virtual('connectionCount').get(function() {
  return this.connections.length
})

// 方法 - 验证规则结构
RuleSchema.methods.validateStructure = function(): boolean {
  // 检查节点之间的连接是否有效
  const nodeIds = new Set(this.nodes.map(node => node.id))
  
  for (const connection of this.connections) {
    if (!nodeIds.has(connection.sourceId) || !nodeIds.has(connection.targetId)) {
      return false
    }
  }
  
  return true
}

// 方法 - 生成规则表达式
RuleSchema.methods.generateExpression = function(): string {
  try {
    let expression = 'function evaluateRule(data) {\n'
    
    // 构建节点映射
    const nodeMap = new Map(this.nodes.map(node => [node.id, node]))
    
    // 生成每个节点的表达式
    this.nodes.forEach(node => {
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
          // 查找连接到这个节点的节点
          const andInputs = this.connections
            .filter(conn => conn.targetId === node.id)
            .map(conn => conn.sourceId)
          
          if (andInputs.length) {
            expression += `  const ${node.id} = ${andInputs.join(' && ')};\n`
          } else {
            expression += `  const ${node.id} = true;\n`
          }
          break
          
        case 'or':
          const orInputs = this.connections
            .filter(conn => conn.targetId === node.id)
            .map(conn => conn.sourceId)
          
          if (orInputs.length) {
            expression += `  const ${node.id} = ${orInputs.join(' || ')};\n`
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
    const startNode = this.nodes.find(n => n.type === 'start')
    if (startNode) {
      const startOutputs = this.connections
        .filter(conn => conn.sourceId === startNode.id)
        .map(conn => conn.targetId)
      
      if (startOutputs.length) {
        expression += `  \n  return ${startOutputs.join(' && ')};\n`
      } else {
        expression += '  \n  return true;\n'
      }
    } else {
      expression += '  \n  return true;\n'
    }
    
    expression += '}'
    return expression
  } catch (error) {
    console.error('生成表达式失败:', error)
    return '// 表达式生成失败'
  }
}

const Rule = mongoose.model<RuleDocument>('Rule', RuleSchema)

export { Rule, RuleDocument, Node, Connection }