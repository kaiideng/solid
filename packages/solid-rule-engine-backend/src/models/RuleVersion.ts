import mongoose, { Schema, Document, Types } from 'mongoose'
import { Node, Connection } from './Rule.js'

interface RuleVersionDocument extends Document {
  ruleId: Types.ObjectId
  version: string
  branch: string
  nodes: Node[]
  connections: Connection[]
  expression: string
  createdBy: Types.ObjectId
  createdAt: Date
  commitMessage: string
  parentVersion: Types.ObjectId | null
  metadata: Record<string, any>
}

const RuleVersionSchema = new Schema<RuleVersionDocument>({
  ruleId: {
    type: Schema.Types.ObjectId,
    ref: 'Rule',
    required: true,
    index: true
  },
  version: {
    type: String,
    required: true
  },
  branch: {
    type: String,
    required: true,
    default: 'main',
    index: true
  },
  nodes: [{
    id: { type: String, required: true },
    type: { type: String, required: true },
    label: { type: String, required: true },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    config: { type: Schema.Types.Mixed, default: {} }
  }],
  connections: [{
    sourceId: { type: String, required: true },
    targetId: { type: String, required: true }
  }],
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
    default: Date.now,
    index: -1
  },
  commitMessage: {
    type: String,
    trim: true
  },
  parentVersion: {
    type: Schema.Types.ObjectId,
    ref: 'RuleVersion',
    default: null
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: {}
  }
})

// 复合索引优化查询性能
RuleVersionSchema.index({ ruleId: 1, branch: 1, createdAt: -1 })
RuleVersionSchema.index({ ruleId: 1, version: 1 }, { unique: true })

// 静态方法 - 创建新版本
RuleVersionSchema.statics.createVersion = async function(
  ruleId: Types.ObjectId,
  ruleData: { nodes: Node[], connections: Connection[], expression: string },
  user: Types.ObjectId,
  branch: string = 'main',
  commitMessage: string = '规则更新'
): Promise<RuleVersionDocument> {
  // 获取当前分支的最新版本
  const latestVersion = await this.findOne(
    { ruleId, branch },
    {},
    { sort: { createdAt: -1 } }
  )
  
  // 生成新版本号
  let version = 'v1.0.0'
  if (latestVersion) {
    const [prefix, major, minor, patch] = latestVersion.version.split(/\.|v/).filter(Boolean)
    version = `v${parseInt(major)}.${parseInt(minor)}.${parseInt(patch) + 1}`
  }
  
  // 创建新版本
  const newVersion = new this({
    ruleId,
    version,
    branch,
    nodes: JSON.parse(JSON.stringify(ruleData.nodes)), // 深拷贝
    connections: JSON.parse(JSON.stringify(ruleData.connections)), // 深拷贝
    expression: ruleData.expression,
    createdBy: user,
    commitMessage,
    parentVersion: latestVersion?._id || null
  })
  
  return await newVersion.save()
}

// 静态方法 - 获取版本历史
RuleVersionSchema.statics.getVersionHistory = async function(
  ruleId: Types.ObjectId,
  branch?: string
): Promise<RuleVersionDocument[]> {
  const query: any = { ruleId }
  if (branch) {
    query.branch = branch
  }
  
  return await this.find(query)
    .populate('createdBy', 'name color')
    .sort({ createdAt: -1 })
}

// 静态方法 - 分支操作
RuleVersionSchema.statics.createBranch = async function(
  ruleId: Types.ObjectId,
  newBranchName: string,
  baseBranch: string = 'main',
  user: Types.ObjectId
): Promise<RuleVersionDocument> {
  // 检查分支是否已存在
  const existingBranch = await this.findOne({
    ruleId,
    branch: newBranchName
  })
  
  if (existingBranch) {
    throw new Error('分支已存在')
  }
  
  // 获取基础分支的最新版本
  const baseVersion = await this.findOne(
    { ruleId, branch: baseBranch },
    {},
    { sort: { createdAt: -1 } }
  )
  
  if (!baseVersion) {
    throw new Error('基础分支不存在')
  }
  
  // 创建新分支的首个版本
  return await this.createVersion(
    ruleId,
    {
      nodes: baseVersion.nodes,
      connections: baseVersion.connections,
      expression: baseVersion.expression
    },
    user,
    newBranchName,
    `从 ${baseBranch} 分支创建`
  )
}

// 静态方法 - 合并分支
RuleVersionSchema.statics.mergeBranch = async function(
  ruleId: Types.ObjectId,
  sourceBranch: string,
  targetBranch: string,
  user: Types.ObjectId,
  commitMessage: string = '合并分支'
): Promise<RuleVersionDocument> {
  // 获取源分支的最新版本
  const sourceVersion = await this.findOne(
    { ruleId, branch: sourceBranch },
    {},
    { sort: { createdAt: -1 } }
  )
  
  if (!sourceVersion) {
    throw new Error('源分支不存在')
  }
  
  // 检查目标分支是否存在
  const targetExists = await this.exists({ ruleId, branch: targetBranch })
  
  if (!targetExists) {
    throw new Error('目标分支不存在')
  }
  
  // 创建合并后的新版本
  return await this.createVersion(
    ruleId,
    {
      nodes: sourceVersion.nodes,
      connections: sourceVersion.connections,
      expression: sourceVersion.expression
    },
    user,
    targetBranch,
    `${commitMessage} (合并自 ${sourceBranch})`
  )
}

// 静态方法 - 获取分支列表
RuleVersionSchema.statics.getBranches = async function(
  ruleId: Types.ObjectId
): Promise<string[]> {
  const versions = await this.find(
    { ruleId },
    { branch: 1 },
    { sort: { createdAt: -1 } }
  )
  
  // 使用Map去重并保持最新顺序
  const branchMap = new Map<string, boolean>()
  for (const version of versions) {
    if (!branchMap.has(version.branch)) {
      branchMap.set(version.branch, true)
    }
  }
  
  return Array.from(branchMap.keys())
}

const RuleVersion = mongoose.model<RuleVersionDocument>('RuleVersion', RuleVersionSchema)

export { RuleVersion, RuleVersionDocument }