import dotenv from 'dotenv';
import path from 'path';

// 加载环境变量
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

export const config = {
  // 服务器配置
  port: process.env.PORT ? parseInt(process.env.PORT) : 8000,
  env: process.env.NODE_ENV || 'development',
  host: process.env.HOST || '0.0.0.0',
  apiPrefix: process.env.API_PREFIX || '/api',
  
  // 数据库配置 - 保持向后兼容
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/rule_engine',
  redisUri: process.env.REDIS_URI || 'redis://localhost:6379',
  
  // 数据库详细配置
  database: {
    url: process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/rule_engine',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      autoIndex: process.env.MONGODB_AUTO_INDEX === 'true',
      connectTimeoutMS: parseInt(process.env.MONGODB_CONNECT_TIMEOUT || '10000', 10),
      socketTimeoutMS: parseInt(process.env.MONGODB_SOCKET_TIMEOUT || '30000', 10),
    },
  },
  
  // Redis详细配置
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || '',
    username: process.env.REDIS_USERNAME || '',
    db: parseInt(process.env.REDIS_DB || '0', 10),
  },
  
  // 安全配置 - 保持向后兼容
  jwtSecret: process.env.JWT_SECRET || 'your-secret-key',
  
  // JWT详细配置
  jwt: {
    accessTokenSecret: process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'your-secret-key',
    refreshTokenSecret: process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || 'your-refresh-secret-key',
    accessTokenExpiry: process.env.JWT_ACCESS_EXPIRY || '15m',
    refreshTokenExpiry: process.env.JWT_REFRESH_EXPIRY || '7d',
    accessTokenExpirySeconds: 900, // 15分钟
    refreshTokenExpirySeconds: 604800, // 7天
    issuer: process.env.JWT_ISSUER || 'solid-rule-engine',
    audience: process.env.JWT_AUDIENCE || 'solid-rule-engine-client',
  },
  
  // CORS配置 - 保持向后兼容
  corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:8080'],
  
  // CORS详细配置
  cors: {
    allowedOrigins: process.env.CORS_ALLOWED_ORIGINS?.split(',') || process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:8080', 'http://localhost:5173'],
    credentials: process.env.CORS_CREDENTIALS === 'true',
  },
  
  // 性能配置
  maxConcurrentConnections: process.env.MAX_CONCURRENT_CONNECTIONS ? parseInt(process.env.MAX_CONCURRENT_CONNECTIONS) : 5000,
  messageQueueSize: process.env.MESSAGE_QUEUE_SIZE ? parseInt(process.env.MESSAGE_QUEUE_SIZE) : 10000,
  
  // 日志配置
  logLevel: process.env.LOG_LEVEL || 'info',
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'combined',
    file: process.env.LOG_FILE || null,
  },
  
  // 规则引擎配置
  maxRulesPerUser: process.env.MAX_RULES_PER_USER ? parseInt(process.env.MAX_RULES_PER_USER) : 100,
  maxNodesPerRule: process.env.MAX_NODES_PER_RULE ? parseInt(process.env.MAX_NODES_PER_RULE) : 1000,
  
  // 协作配置
  maxUsersPerDocument: process.env.MAX_USERS_PER_DOCUMENT ? parseInt(process.env.MAX_USERS_PER_DOCUMENT) : 200,
  
  // 缓存配置
  redisCacheExpiry: process.env.REDIS_CACHE_EXPIRY ? parseInt(process.env.REDIS_CACHE_EXPIRY) : 3600, // 1小时
  
  // 限流配置 - 保持向后兼容
  rateLimitWindowMs: process.env.RATE_LIMIT_WINDOW_MS ? parseInt(process.env.RATE_LIMIT_WINDOW_MS) : 15 * 60 * 1000, // 15分钟
  rateLimitMax: process.env.RATE_LIMIT_MAX ? parseInt(process.env.RATE_LIMIT_MAX) : 10000,
  
  // 限流详细配置
  security: {
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_MS || '15 * 60 * 1000', 10),
      max: parseInt(process.env.RATE_LIMIT_MAX || '10000', 10),
      standardHeaders: process.env.RATE_LIMIT_STANDARD_HEADERS === 'true',
      legacyHeaders: process.env.RATE_LIMIT_LEGACY_HEADERS === 'true',
    },
    password: {
      saltRounds: parseInt(process.env.PASSWORD_SALT_ROUNDS || '12', 10),
      minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '8', 10),
    },
  },
  
  // Socket配置
  socket: {
    authTimeout: parseInt(process.env.SOCKET_AUTH_TIMEOUT || '5000', 10),
    pingInterval: parseInt(process.env.SOCKET_PING_INTERVAL || '25000', 10),
    pingTimeout: parseInt(process.env.SOCKET_PING_TIMEOUT || '50000', 10),
  },
  
  // 规则版本控制
  maxRuleVersions: process.env.MAX_RULE_VERSIONS ? parseInt(process.env.MAX_RULE_VERSIONS) : 100
};

/**
 * 验证必需的配置项
 */
export const validateConfig = (): boolean => {
  const requiredConfig = [
    { name: 'JWT_SECRET', value: config.jwtSecret },
    { name: 'MONGO_URI', value: config.mongoUri },
  ];

  let isValid = true;

  requiredConfig.forEach(({ name, value }) => {
    if (!value || (typeof value === 'string' && value.includes('your-secret-key'))) {
      console.error(`警告: 配置项 ${name} 未设置或使用默认值，在生产环境中必须配置`);
      if (config.env === 'production') {
        isValid = false;
      }
    }
  });

  return isValid;
};

/**
 * 获取配置的环境标识
 */
export const isDevelopment = (): boolean => {
  return config.env === 'development';
};

export const isProduction = (): boolean => {
  return config.env === 'production';
};

export const isTest = (): boolean => {
  return config.env === 'test';
};