import mongoose, { Schema, Document, Types } from 'mongoose'

interface UserDocument extends Document {
  name: string
  email: string
  color: string
  isOnline: boolean
  lastActive: Date
  createdAt: Date
  updatedAt: Date
  settings: Record<string, any>
}

const UserSchema = new Schema<UserDocument>({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
    lowercase: true
  },
  color: {
    type: String,
    required: true
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  lastActive: {
    type: Date,
    default: Date.now
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  settings: {
    type: Schema.Types.Mixed,
    default: {}
  }
})

// 索引优化
UserSchema.index({ email: 1 })
UserSchema.index({ isOnline: 1 })
UserSchema.index({ lastActive: -1 })

// 中间件 - 自动更新updatedAt
UserSchema.pre<UserDocument>('save', function(next) {
  this.updatedAt = new Date()
  next()
})

// 方法 - 更新在线状态
UserSchema.methods.setOnlineStatus = function(isOnline: boolean): Promise<void> {
  this.isOnline = isOnline
  this.lastActive = new Date()
  return this.save()
}

// 方法 - 更新用户设置
UserSchema.methods.updateSettings = function(settings: Record<string, any>): Promise<void> {
  this.settings = { ...this.settings, ...settings }
  return this.save()
}

const User = mongoose.model<UserDocument>('User', UserSchema)

export { User, UserDocument }