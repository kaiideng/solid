import mongoose from 'mongoose';
import { config } from './config';

// 数据库连接选项
const dbOptions: mongoose.ConnectOptions = {
  autoIndex: config.database.autoIndex,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  family: 4,
};

/**
 * 初始化数据库连接
 */
export const connectDatabase = async () => {
  try {
    // 连接MongoDB数据库
    await mongoose.connect(config.database.uri, dbOptions);
    console.log('✓ 数据库连接成功');
    
    // 监听数据库连接事件
    mongoose.connection.on('error', (error) => {
      console.error('数据库连接错误:', error);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.warn('数据库连接已断开');
    });
    
    mongoose.connection.on('reconnected', () => {
      console.log('数据库重新连接成功');
    });
    
  } catch (error) {
    console.error('✗ 数据库连接失败:', error);
    process.exit(1);
  }
};

/**
 * 关闭数据库连接
 */
export const disconnectDatabase = async () => {
  try {
    await mongoose.disconnect();
    console.log('数据库连接已关闭');
  } catch (error) {
    console.error('关闭数据库连接时出错:', error);
  }
};

/**
 * 检查数据库连接状态
 */
export const checkDatabaseConnection = () => {
  return mongoose.connection.readyState === 1;
};

// 导出mongoose实例供其他模块使用
export default mongoose;