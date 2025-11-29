import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '../config/config';
import { User } from '../models/User';
import { redisService } from './redisService';
import { CustomError } from '../middleware/errorHandler';

interface JwtPayload {
  userId: string;
  username: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

class AuthService {
  /**
   * 哈希密码
   */
  public async hashPassword(password: string): Promise<string> {
    try {
      const salt = await bcrypt.genSalt(12);
      const hashedPassword = await bcrypt.hash(password, salt);
      return hashedPassword;
    } catch (error) {
      console.error('密码哈希失败:', error);
      throw new CustomError('密码处理失败', 500);
    }
  }

  /**
   * 验证密码
   */
  public async verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
    try {
      return await bcrypt.compare(password, hashedPassword);
    } catch (error) {
      console.error('密码验证失败:', error);
      throw new CustomError('密码验证失败', 500);
    }
  }

  /**
   * 生成JWT令牌
   */
  public generateToken(user: User, isRefreshToken: boolean = false): string {
    const payload: Partial<JwtPayload> = {
      userId: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role,
    };

    const options: jwt.SignOptions = {
      expiresIn: isRefreshToken ? config.jwt.refreshTokenExpiry : config.jwt.accessTokenExpiry,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
    };

    const secret = isRefreshToken ? config.jwt.refreshTokenSecret : config.jwt.accessTokenSecret;
    
    try {
      return jwt.sign(payload, secret, options);
    } catch (error) {
      console.error('生成令牌失败:', error);
      throw new CustomError('令牌生成失败', 500);
    }
  }

  /**
   * 生成令牌对（访问令牌和刷新令牌）
   */
  public async generateTokenPair(user: User): Promise<TokenPair> {
    const accessToken = this.generateToken(user, false);
    const refreshToken = this.generateToken(user, true);

    // 存储刷新令牌到Redis，用于后续验证和吊销
    const refreshTokenKey = `refresh_token:${user._id}:${refreshToken.substring(0, 10)}`;
    await redisService.set(
      refreshTokenKey,
      { userId: user._id.toString(), token: refreshToken },
      config.jwt.refreshTokenExpirySeconds
    );

    return { accessToken, refreshToken };
  }

  /**
   * 验证JWT令牌
   */
  public verifyToken(token: string, isRefreshToken: boolean = false): JwtPayload {
    const secret = isRefreshToken ? config.jwt.refreshTokenSecret : config.jwt.accessTokenSecret;

    try {
      const decoded = jwt.verify(token, secret) as JwtPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new CustomError('令牌已过期', 401);
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new CustomError('无效的令牌', 401);
      } else {
        throw new CustomError('令牌验证失败', 401);
      }
    }
  }

  /**
   * 刷新令牌
   */
  public async refreshTokenPair(refreshToken: string): Promise<TokenPair> {
    // 验证刷新令牌
    const decoded = this.verifyToken(refreshToken, true);

    // 检查令牌是否在Redis中（未被吊销）
    const refreshTokenKeyPattern = `refresh_token:${decoded.userId}:*`;
    const keys = await this.getRedisKeysByPattern(refreshTokenKeyPattern);

    let tokenFound = false;
    for (const key of keys) {
      const storedToken = await redisService.get(key);
      if (storedToken && storedToken.token === refreshToken) {
        tokenFound = true;
        break;
      }
    }

    if (!tokenFound) {
      throw new CustomError('刷新令牌已被吊销', 401);
    }

    // 获取用户信息
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) {
      throw new CustomError('用户不存在', 404);
    }

    // 吊销旧的刷新令牌
    await this.revokeRefreshToken(refreshToken, decoded.userId);

    // 生成新的令牌对
    return this.generateTokenPair(user);
  }

  /**
   * 吊销刷新令牌
   */
  public async revokeRefreshToken(refreshToken: string, userId: string): Promise<void> {
    const refreshTokenKeyPattern = `refresh_token:${userId}:*`;
    const keys = await this.getRedisKeysByPattern(refreshTokenKeyPattern);

    for (const key of keys) {
      const storedToken = await redisService.get(key);
      if (storedToken && storedToken.token === refreshToken) {
        await redisService.del(key);
        break;
      }
    }
  }

  /**
   * 吊销用户所有刷新令牌
   */
  public async revokeAllUserTokens(userId: string): Promise<void> {
    const refreshTokenKeyPattern = `refresh_token:${userId}:*`;
    const keys = await this.getRedisKeysByPattern(refreshTokenKeyPattern);

    for (const key of keys) {
      await redisService.del(key);
    }
  }

  /**
   * 通过模式获取Redis键（模拟keys命令）
   */
  private async getRedisKeysByPattern(pattern: string): Promise<string[]> {
    try {
      // 使用SCAN命令替代KEYS以避免阻塞
      const keys: string[] = [];
      let cursor = '0';
      
      do {
        const [newCursor, resultKeys] = await redisService.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = newCursor;
        keys.push(...resultKeys);
      } while (cursor !== '0');
      
      return keys;
    } catch (error) {
      console.error(`获取Redis键失败 [${pattern}]:`, error);
      return [];
    }
  }

  /**
   * 生成随机验证码
   */
  public generateVerificationCode(length: number = 6): string {
    return Math.floor(Math.random() * Math.pow(10, length))
      .toString()
      .padStart(length, '0');
  }

  /**
   * 验证用户角色
   */
  public hasPermission(userRole: string, requiredRoles: string[]): boolean {
    // 管理员拥有所有权限
    if (userRole === 'admin') {
      return true;
    }
    return requiredRoles.includes(userRole);
  }

  /**
   * 生成密码重置令牌
   */
  public async generatePasswordResetToken(userId: string): Promise<string> {
    const token = this.generateVerificationCode(8);
    const tokenKey = `reset_token:${userId}`;
    
    // 存储令牌到Redis，有效期15分钟
    await redisService.set(tokenKey, token, 900);
    
    return token;
  }

  /**
   * 验证密码重置令牌
   */
  public async verifyPasswordResetToken(userId: string, token: string): Promise<boolean> {
    const tokenKey = `reset_token:${userId}`;
    const storedToken = await redisService.get<string>(tokenKey);
    
    if (!storedToken) {
      return false;
    }
    
    return storedToken === token;
  }

  /**
   * 清除密码重置令牌
   */
  public async clearPasswordResetToken(userId: string): Promise<void> {
    const tokenKey = `reset_token:${userId}`;
    await redisService.del(tokenKey);
  }

  /**
   * 验证邮箱格式
   */
  public isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * 验证密码强度
   */
  public checkPasswordStrength(password: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (password.length < 8) {
      errors.push('密码长度至少为8个字符');
    }
    
    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含至少一个大写字母');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含至少一个小写字母');
    }
    
    if (!/\d/.test(password)) {
      errors.push('密码必须包含至少一个数字');
    }
    
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      errors.push('密码必须包含至少一个特殊字符');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

// 导出单例实例
export const authService = new AuthService();