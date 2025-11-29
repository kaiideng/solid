import mongoose, { Schema, Document, Types } from 'mongoose'

interface UserActionDocument extends Document {
  userId: Types.ObjectId
  ruleId: Types.ObjectId
  actionType: string
  actionData: Record<string, any>
  timestamp: Date
  position: { x: number; y: number }
  ipAddress: string
  userAgent: string
  metadata: Record<string, any>
}

const UserActionSchema = new Schema<UserActionDocument>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  ruleId: {
    type: Schema.Types.ObjectId,
    ref: 'Rule',
    required: true,
    index: true
  },
  actionType: {
    type: String,
    required: true,
    index: true,
    enum: [
      'addNode',
      'moveNode',
      'deleteNode',
      'connectNodes',
      'disconnectNodes',
      'updateNodeConfig',
      'saveRule',
      'loadRule',
      'createBranch',
      'switchBranch',
      'mergeBranch',
      'createVersion',
      'selectNode',
      'deselectNode',
      'zoomIn',
      'zoomOut',
      'panCanvas'
    ]
  },
  actionData: {
    type: Schema.Types.Mixed,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: -1
  },
  position: {
    x: { type: Number },
    y: { type: Number }
  },
  ipAddress: {
    type: String
  },
  userAgent: {
    type: String
  },
  metadata: {
    type: Schema.Types.Mixed,
    default: {}
  }
})

// 复合索引优化查询性能
UserActionSchema.index({ ruleId: 1, timestamp: -1 })
UserActionSchema.index({ userId: 1, timestamp: -1 })
UserActionSchema.index({ ruleId: 1, actionType: 1, timestamp: -1 })

// 静态方法 - 记录用户操作
UserActionSchema.statics.logAction = async function(
  userId: Types.ObjectId,
  ruleId: Types.ObjectId,
  actionType: string,
  actionData: Record<string, any>,
  context: {
    position?: { x: number; y: number }
    ipAddress?: string
    userAgent?: string
    metadata?: Record<string, any>
  } = {}
): Promise<UserActionDocument> {
  const action = new this({
    userId,
    ruleId,
    actionType,
    actionData,
    timestamp: new Date(),
    position: context.position,
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
    metadata: context.metadata || {}
  })
  
  return await action.save()
}

// 静态方法 - 获取操作历史
UserActionSchema.statics.getActionHistory = async function(
  ruleId: Types.ObjectId,
  options: {
    limit?: number
    offset?: number
    startDate?: Date
    endDate?: Date
    actionTypes?: string[]
    userId?: Types.ObjectId
  } = {}
): Promise<UserActionDocument[]> {
  const query: any = { ruleId }
  
  if (options.startDate) {
    query.timestamp = { ...query.timestamp, $gte: options.startDate }
  }
  
  if (options.endDate) {
    query.timestamp = { ...query.timestamp, $lte: options.endDate }
  }
  
  if (options.actionTypes && options.actionTypes.length) {
    query.actionType = { $in: options.actionTypes }
  }
  
  if (options.userId) {
    query.userId = options.userId
  }
  
  return await this.find(query)
    .populate('userId', 'name color')
    .sort({ timestamp: -1 })
    .limit(options.limit || 100)
    .skip(options.offset || 0)
}

// 静态方法 - 获取用户操作统计
UserActionSchema.statics.getUserActionStats = async function(
  ruleId: Types.ObjectId,
  userId: Types.ObjectId,
  startDate: Date,
  endDate: Date
): Promise<Record<string, number>> {
  const actions = await this.find({
    ruleId,
    userId,
    timestamp: { $gte: startDate, $lte: endDate }
  })
  
  const stats: Record<string, number> = {}
  
  actions.forEach(action => {
    stats[action.actionType] = (stats[action.actionType] || 0) + 1
  })
  
  return stats
}

// 静态方法 - 获取规则活动时间线
UserActionSchema.statics.getRuleActivityTimeline = async function(
  ruleId: Types.ObjectId,
  interval: 'hour' | 'day' | 'week' = 'day'
): Promise<Array<{ time: string; count: number }>> {
  const pipeline: any[] = [
    { $match: { ruleId } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: interval === 'hour' ? '%Y-%m-%d %H:00' : interval === 'day' ? '%Y-%m-%d' : '%Y-%U',
            date: '$timestamp'
          }
        },
        count: { $sum: 1 }
      }
    },
    { $sort: { _id: 1 } }
  ]
  
  const result = await this.aggregate(pipeline)
  
  return result.map(item => ({
    time: item._id,
    count: item.count
  }))
}

// 静态方法 - 清理旧数据
UserActionSchema.statics.cleanupOldActions = async function(
  daysToKeep: number = 90
): Promise<{ deletedCount: number }> {
  const cutoffDate = new Date()
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)
  
  const result = await this.deleteMany({ timestamp: { $lt: cutoffDate } })
  return { deletedCount: result.deletedCount || 0 }
}

const UserAction = mongoose.model<UserActionDocument>('UserAction', UserActionSchema)

export { UserAction, UserActionDocument }