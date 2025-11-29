import Redis from 'ioredis';
import { config } from '../config/config';

class RedisService {
  private client: Redis;
  private subscribers: Map<string, Set<(data: any) => void>> = new Map();
  private isConnected: boolean = false;

  constructor() {
    this.client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      username: config.redis.username,
      db: config.redis.db,
      reconnectOnError: (err) => {
        console.error('Redis 重连错误:', err);
        return true;
      },
    });

    this.setupEventListeners();
  }

  private setupEventListeners() {
    // 连接成功
    this.client.on('connect', () => {
      console.log('Redis 连接成功');
      this.isConnected = true;
    });

    // 连接错误
    this.client.on('error', (err) => {
      console.error('Redis 连接错误:', err);
      this.isConnected = false;
    });

    // 重新连接
    this.client.on('reconnecting', (params) => {
      console.log('Redis 重新连接中...', params);
    });

    // 断开连接
    this.client.on('end', () => {
      console.log('Redis 连接已断开');
      this.isConnected = false;
    });
  }

  /**
   * 检查连接状态
   */
  public async checkConnection(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch (error) {
      console.error('Redis 连接检查失败:', error);
      return false;
    }
  }

  /**
   * 设置键值对
   */
  public async set(key: string, value: any, expireTime?: number): Promise<boolean> {
    try {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
      
      if (expireTime) {
        await this.client.set(key, stringValue, 'EX', expireTime);
      } else {
        await this.client.set(key, stringValue);
      }
      
      return true;
    } catch (error) {
      console.error(`Redis set 失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * 获取值
   */
  public async get<T = any>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (!value) return null;
      
      // 尝试解析JSON，失败则返回原始字符串
      try {
        return JSON.parse(value) as T;
      } catch {
        return value as unknown as T;
      }
    } catch (error) {
      console.error(`Redis get 失败 [${key}]:`, error);
      return null;
    }
  }

  /**
   * 删除键
   */
  public async del(key: string): Promise<boolean> {
    try {
      await this.client.del(key);
      return true;
    } catch (error) {
      console.error(`Redis del 失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * 过期时间
   */
  public async expire(key: string, seconds: number): Promise<boolean> {
    try {
      await this.client.expire(key, seconds);
      return true;
    } catch (error) {
      console.error(`Redis expire 失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * Hash 设置字段
   */
  public async hset(key: string, field: string, value: any): Promise<boolean> {
    try {
      const stringValue = typeof value === 'string' ? value : JSON.stringify(value);
      await this.client.hset(key, field, stringValue);
      return true;
    } catch (error) {
      console.error(`Redis hset 失败 [${key}:${field}]:`, error);
      return false;
    }
  }

  /**
   * Hash 获取字段
   */
  public async hget<T = any>(key: string, field: string): Promise<T | null> {
    try {
      const value = await this.client.hget(key, field);
      if (!value) return null;
      
      // 尝试解析JSON
      try {
        return JSON.parse(value) as T;
      } catch {
        return value as unknown as T;
      }
    } catch (error) {
      console.error(`Redis hget 失败 [${key}:${field}]:`, error);
      return null;
    }
  }

  /**
   * Hash 获取所有字段
   */
  public async hgetall<T = Record<string, any>>(key: string): Promise<T | null> {
    try {
      const values = await this.client.hgetall(key);
      if (!values || Object.keys(values).length === 0) return null;
      
      // 解析所有字段值
      const result: any = {};
      for (const [field, value] of Object.entries(values)) {
        try {
          result[field] = JSON.parse(value);
        } catch {
          result[field] = value;
        }
      }
      
      return result as T;
    } catch (error) {
      console.error(`Redis hgetall 失败 [${key}]:`, error);
      return null;
    }
  }

  /**
   * Hash 删除字段
   */
  public async hdel(key: string, field: string): Promise<boolean> {
    try {
      await this.client.hdel(key, field);
      return true;
    } catch (error) {
      console.error(`Redis hdel 失败 [${key}:${field}]:`, error);
      return false;
    }
  }

  /**
   * 列表添加元素
   */
  public async lpush(key: string, ...values: any[]): Promise<boolean> {
    try {
      const stringValues = values.map(v => 
        typeof v === 'string' ? v : JSON.stringify(v)
      );
      await this.client.lpush(key, ...stringValues);
      return true;
    } catch (error) {
      console.error(`Redis lpush 失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * 列表获取范围
   */
  public async lrange<T = any>(key: string, start: number, stop: number): Promise<T[]> {
    try {
      const values = await this.client.lrange(key, start, stop);
      
      // 尝试解析每个元素
      return values.map(v => {
        try {
          return JSON.parse(v) as T;
        } catch {
          return v as unknown as T;
        }
      });
    } catch (error) {
      console.error(`Redis lrange 失败 [${key}]:`, error);
      return [];
    }
  }

  /**
   * 设置锁定
   */
  public async acquireLock(key: string, value: string, ttl: number): Promise<boolean> {
    try {
      const result = await this.client.set(key, value, 'NX', 'EX', ttl);
      return result === 'OK';
    } catch (error) {
      console.error(`Redis 锁定失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * 释放锁定（安全方式，验证值）
   */
  public async releaseLock(key: string, value: string): Promise<boolean> {
    try {
      // 使用Lua脚本确保原子操作
      const script = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;
      
      const result = await this.client.eval(script, 1, key, value);
      return result === 1;
    } catch (error) {
      console.error(`Redis 释放锁定失败 [${key}]:`, error);
      return false;
    }
  }

  /**
   * 发布消息
   */
  public async publish(channel: string, message: any): Promise<boolean> {
    try {
      const stringMessage = typeof message === 'string' ? message : JSON.stringify(message);
      await this.client.publish(channel, stringMessage);
      return true;
    } catch (error) {
      console.error(`Redis publish 失败 [${channel}]:`, error);
      return false;
    }
  }

  /**
   * 订阅消息（本地实现，避免阻塞）
   */
  public subscribe(channel: string, callback: (data: any) => void): void {
    if (!this.subscribers.has(channel)) {
      this.subscribers.set(channel, new Set());
      
      // 创建专用的订阅客户端
      const subscriber = new Redis({
        host: config.redis.host,
        port: config.redis.port,
        password: config.redis.password,
        username: config.redis.username,
        db: config.redis.db,
      });

      subscriber.on('message', (subChannel, message) => {
        if (subChannel === channel) {
          try {
            const data = JSON.parse(message);
            const callbacks = this.subscribers.get(channel);
            callbacks?.forEach(cb => cb(data));
          } catch (error) {
            console.error(`解析订阅消息失败 [${channel}]:`, error);
          }
        }
      });

      subscriber.subscribe(channel).catch(err => {
        console.error(`Redis subscribe 失败 [${channel}]:`, err);
      });
    }

    const callbacks = this.subscribers.get(channel);
    callbacks?.add(callback);
  }

  /**
   * 取消订阅
   */
  public unsubscribe(channel: string, callback: (data: any) => void): void {
    const callbacks = this.subscribers.get(channel);
    if (callbacks) {
      callbacks.delete(callback);
      
      if (callbacks.size === 0) {
        this.subscribers.delete(channel);
      }
    }
  }

  /**
   * 关闭连接
   */
  public async disconnect(): Promise<void> {
    try {
      await this.client.quit();
      console.log('Redis 连接已关闭');
    } catch (error) {
      console.error('关闭Redis连接失败:', error);
    }
  }

  /**
   * 获取连接状态
   */
  public getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

// 导出单例实例
export const redisService = new RedisService();