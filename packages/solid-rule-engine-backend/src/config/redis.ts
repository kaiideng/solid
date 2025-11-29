import Redis from 'ioredis'
import { config } from './config'

export let redisClient: Redis | null = null

// 初始化Redis连接
export const initializeRedis = async () => {
  try {
    const client = new Redis({
      url: config.redis.uri,
      keepAlive: 10000,
      connectTimeout: 5000,
      maxRetriesPerRequest: 3
    })
    
    // 错误处理
    client.on('error', (err) => {
      console.error('Redis客户端错误:', err)
    })
    
    client.on('connect', () => {
      console.log('Redis连接中...')
    })
    
    client.on('ready', () => {
      console.log('Redis准备就绪')
    })
    
    client.on('end', () => {
      console.log('Redis连接已关闭')
    })
    
    // 连接到Redis
    // ioredis会自动连接
    
    // 设置最大内存策略
    await client.config('SET', 'maxmemory-policy', 'volatile-lru')
    
    redisClient = client
    return client
  } catch (error) {
    console.error('Redis初始化失败:', error)
    throw error
  }
}

// 获取Redis客户端实例
export const getRedisClient = (): RedisClientType => {
  if (!redisClient) {
    throw new Error('Redis客户端未初始化')
  }
  return redisClient
}

// 缓存操作封装
export const cache = {
  // 设置缓存
  async set(key: string, value: any, expiry?: number): Promise<void> {
    const client = getRedisClient()
    const jsonValue = JSON.stringify(value)
    if (expiry) {
      await client.set(key, jsonValue, 'EX', expiry)
    } else {
      await client.set(key, jsonValue, 'EX', config.redis.defaultExpiry)
    }
  },
  
  // 获取缓存
  async get<T>(key: string): Promise<T | null> {
    const client = getRedisClient()
    const value = await client.get(key)
    return value ? JSON.parse(value) : null
  },
  
  // 删除缓存
  async del(key: string): Promise<void> {
    const client = getRedisClient()
    await client.del(key)
  },
  
  // 检查缓存是否存在
  async exists(key: string): Promise<boolean> {
    const client = getRedisClient()
    const result = await client.exists(key)
    return result > 0
  },
  
  // 增加计数器
  async increment(key: string): Promise<number> {
    const client = getRedisClient()
    return await client.incr(key)
  },
  
  // 设置哈希值
  async hSet(key: string, field: string, value: any): Promise<void> {
    const client = getRedisClient()
    await client.hSet(key, field, JSON.stringify(value))
  },
  
  // 获取哈希值
  async hGet<T>(key: string, field: string): Promise<T | null> {
    const client = getRedisClient()
    const value = await client.hGet(key, field)
    return value ? JSON.parse(value) : null
  },
  
  // 获取所有哈希字段
  async hGetAll<T>(key: string): Promise<Record<string, T>> {
    const client = getRedisClient()
    const values = await client.hGetAll(key)
    const result: Record<string, T> = {}
    
    for (const [field, value] of Object.entries(values)) {
      result[field] = JSON.parse(value)
    }
    
    return result
  },
  
  // 添加到集合
  async sAdd(key: string, ...members: string[]): Promise<void> {
    const client = getRedisClient()
    await client.sAdd(key, members)
  },
  
  // 从集合移除
  async sRem(key: string, ...members: string[]): Promise<void> {
    const client = getRedisClient()
    await client.sRem(key, members)
  },
  
  // 获取集合所有成员
  async sMembers(key: string): Promise<string[]> {
    const client = getRedisClient()
    return await client.sMembers(key)
  },
  
  // 添加到列表
  async lPush(key: string, ...values: any[]): Promise<void> {
    const client = getRedisClient()
    const stringValues = values.map(v => JSON.stringify(v))
    await client.lPush(key, stringValues)
  },
  
  // 获取列表范围
  async lRange<T>(key: string, start: number, stop: number): Promise<T[]> {
    const client = getRedisClient()
    const values = await client.lRange(key, start, stop)
    return values.map(v => JSON.parse(v))
  }
}