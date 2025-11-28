import { User } from '../types';
import { SocketService } from './socket';

// 生成随机颜色
const generateRandomColor = (): string => {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8C471', '#82E0AA', '#F1948A', '#85C1E2', '#D7BDE2',
    '#AED6F1', '#D5DBDB', '#FAD7A0', '#A9DFBF', '#FAD7A0'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
};

export class UserService {
  private static instance: UserService;
  private users: Map<string, User> = new Map();
  private currentUserId: string = '';
  private listeners: Map<string, Set<() => void>> = new Map();
  private cursorUpdateThrottle: number = 50; // 光标更新节流时间（毫秒）
  private lastCursorUpdate: number = 0;

  private constructor() {}

  public static getInstance(): UserService {
    if (!UserService.instance) {
      UserService.instance = new UserService();
    }
    return UserService.instance;
  }

  // 设置当前用户
  public setCurrentUser(username: string): void {
    const userId = `user_${generateId()}`;
    this.currentUserId = userId;

    const currentUser: User = {
      id: userId,
      name: username,
      color: generateRandomColor(),
      isCurrent: true
    };

    this.users.set(userId, currentUser);

    // 监听WebSocket事件
    const socketService = SocketService.getInstance();
    socketService.on('user-join', this.handleUserJoin.bind(this));
    socketService.on('user-leave', this.handleUserLeave.bind(this));
    socketService.on('user-cursor-move', this.handleUserCursorMove.bind(this));

    // 发送用户加入消息
    socketService.emit('user-join', {
      userId,
      name: username,
      color: currentUser.color
    });

    this.notifyListeners('users-changed');
  }

  // 获取当前用户ID
  public getCurrentUser(): string {
    return this.currentUserId;
  }

  // 获取用户列表
  public getUsers(): User[] {
    return Array.from(this.users.values());
  }

  // 更新用户光标位置
  public updateUserCursor(userId: string, cellId: string): void {
    const user = this.users.get(userId);
    if (!user) return;

    // 节流处理，避免频繁发送
    const now = Date.now();
    if (now - this.lastCursorUpdate < this.cursorUpdateThrottle && userId === this.currentUserId) {
      return;
    }

    user.cursor = cellId;
    this.lastCursorUpdate = now;

    // 如果是当前用户，发送到服务器
    if (userId === this.currentUserId) {
      const socketService = SocketService.getInstance();
      socketService.emit('user-cursor-move', {
        userId,
        cellId,
        timestamp: now
      });
    }

    this.notifyListeners('users-changed');
  }

  // 处理用户加入
  private handleUserJoin(data: { userId: string; name: string; color: string }): void {
    if (data.userId === this.currentUserId) return;

    const user: User = {
      id: data.userId,
      name: data.name,
      color: data.color,
      isCurrent: false
    };

    this.users.set(data.userId, user);
    this.notifyListeners('users-changed');
  }

  // 处理用户离开
  private handleUserLeave(data: { userId: string }): void {
    if (data.userId === this.currentUserId) return;

    this.users.delete(data.userId);
    this.notifyListeners('users-changed');
  }

  // 处理用户光标移动
  private handleUserCursorMove(data: { userId: string; cellId: string; timestamp: number }): void {
    if (data.userId === this.currentUserId) return;

    const user = this.users.get(data.userId);
    if (user) {
      user.cursor = data.cellId;
      this.notifyListeners('users-changed');
    }
  }

  // 添加监听器
  public on(event: string, callback: () => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  // 移除监听器
  public off(event: string, callback: () => void): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.delete(callback);
      if (callbacks.size === 0) {
        this.listeners.delete(event);
      }
    }
  }

  // 通知监听器
  private notifyListeners(event: string): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach((callback) => {
        try {
          callback();
        } catch (error) {
          console.error('Error in user listener:', error);
        }
      });
    }
  }
}

// 生成随机ID
const generateId = (): string => {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
};
