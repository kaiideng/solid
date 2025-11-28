import WebSocket from 'ws';
import http from 'http';
import express from 'express';
import cors from 'cors';

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());

// 存储房间和用户信息
interface Room {
  id: string;
  users: Map<string, WebSocket>;
  cells: Map<string, any>;
  versions: any[];
}

const rooms: Map<string, Room> = new Map();

// HTTP路由
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Solid Collaborative Spreadsheet Server is running' });
});

app.get('/rooms', (req, res) => {
  res.json({
    rooms: Array.from(rooms.keys()),
    totalRooms: rooms.size
  });
});

app.get('/room/:roomId', (req, res) => {
  const roomId = req.params.roomId;
  const room = rooms.get(roomId);
  
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  
  res.json({
    roomId,
    users: Array.from(room.users.keys()),
    totalUsers: room.users.size,
    totalCells: room.cells.size,
    totalVersions: room.versions.length
  });
});

// WebSocket连接处理
wss.on('connection', (ws: WebSocket) => {
  let currentRoomId: string | null = null;
  let currentUserId: string | null = null;
  let currentUsername: string | null = null;

  ws.on('message', (message: WebSocket.Data) => {
    try {
      const parsedMessage = JSON.parse(message.toString());
      const { type, data } = parsedMessage;

      switch (type) {
        case 'join':
          handleJoin(ws, data);
          break;
        case 'cell-update':
          handleCellUpdate(ws, data);
          break;
        case 'user-cursor-move':
          handleUserCursorMove(ws, data);
          break;
        case 'version-revert':
          handleVersionRevert(ws, data);
          break;
        case 'branch-create':
          handleBranchCreate(ws, data);
          break;
        case 'branch-switch':
          handleBranchSwitch(ws, data);
          break;
        default:
          console.log('Unknown message type:', type);
      }
    } catch (error) {
      console.error('Error processing message:', error);
    }
  });

  ws.on('close', () => {
    handleDisconnect();
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  // 处理用户加入房间
  function handleJoin(ws: WebSocket, data: { roomId: string; username: string }) {
    const { roomId, username } = data;
    
    // 创建房间如果不存在
    if (!rooms.has(roomId)) {
      rooms.set(roomId, {
        id: roomId,
        users: new Map(),
        cells: new Map(),
        versions: []
      });
    }

    const room = rooms.get(roomId)!;
    const userId = `user_${generateId()}`;

    // 存储用户信息
    room.users.set(userId, ws);
    currentRoomId = roomId;
    currentUserId = userId;
    currentUsername = username;

    // 发送欢迎消息
    ws.send(JSON.stringify({
      type: 'welcome',
      data: {
        userId,
        roomId,
        message: `Welcome to room ${roomId}, ${username}!`,
        users: Array.from(room.users.keys())
      }
    }));

    // 通知其他用户
    broadcastToRoom(roomId, userId, {
      type: 'user-join',
      data: {
        userId,
        name: username,
        color: generateRandomColor()
      }
    });

    console.log(`User ${username} (${userId}) joined room ${roomId}. Total users: ${room.users.size}`);
  }

  // 处理单元格更新
  function handleCellUpdate(ws: WebSocket, data: { cellId: string; value: string }) {
    if (!currentRoomId || !currentUserId) return;

    const room = rooms.get(currentRoomId)!;
    const { cellId, value } = data;

    // 存储单元格数据
    room.cells.set(cellId, {
      value,
      modifiedBy: currentUserId,
      timestamp: Date.now()
    });

    // 创建版本记录
    const version = {
      id: generateId(),
      timestamp: Date.now(),
      author: currentUserId,
      cellId,
      value,
      branch: 'main' // 简化处理，实际应该支持分支
    };
    room.versions.unshift(version);

    // 限制版本历史数量
    if (room.versions.length > 1000) {
      room.versions = room.versions.slice(0, 1000);
    }

    // 广播给房间内其他用户
    broadcastToRoom(currentRoomId, currentUserId, {
      type: 'cell-update',
      data: {
        cellId,
        value,
        timestamp: Date.now(),
        modifiedBy: currentUserId
      }
    });

    // 定期清理过期版本（可选）
    if (room.versions.length % 100 === 0) {
      cleanupOldVersions(room);
    }
  }

  // 处理用户光标移动
  function handleUserCursorMove(ws: WebSocket, data: { cellId: string; timestamp: number }) {
    if (!currentRoomId || !currentUserId) return;

    // 广播给房间内其他用户
    broadcastToRoom(currentRoomId, currentUserId, {
      type: 'user-cursor-move',
      data: {
        userId: currentUserId,
        cellId: data.cellId,
        timestamp: data.timestamp
      }
    });
  }

  // 处理版本回溯
  function handleVersionRevert(ws: WebSocket, data: { versionId: string }) {
    if (!currentRoomId || !currentUserId) return;

    const room = rooms.get(currentRoomId)!;
    const version = room.versions.find((v: any) => v.id === data.versionId);

    if (!version) {
      ws.send(JSON.stringify({
        type: 'error',
        data: { message: 'Version not found' }
      }));
      return;
    }

    // 恢复版本
    room.cells.set(version.cellId, {
      value: version.value,
      modifiedBy: currentUserId,
      timestamp: Date.now()
    });

    // 广播版本回溯
    broadcastToRoom(currentRoomId, currentUserId, {
      type: 'version-revert',
      data: {
        versionId: data.versionId,
        cellId: version.cellId,
        value: version.value,
        timestamp: Date.now(),
        revertedBy: currentUserId
      }
    });
  }

  // 处理分支创建
  function handleBranchCreate(ws: WebSocket, data: { branchName: string }) {
    if (!currentRoomId || !currentUserId) return;

    // 简化处理，实际应该支持分支功能
    ws.send(JSON.stringify({
      type: 'branch-created',
      data: {
        branchName: data.branchName,
        message: `Branch ${data.branchName} created successfully`
      }
    }));
  }

  // 处理分支切换
  function handleBranchSwitch(ws: WebSocket, data: { branchName: string }) {
    if (!currentRoomId || !currentUserId) return;

    // 简化处理，实际应该支持分支功能
    ws.send(JSON.stringify({
      type: 'branch-switched',
      data: {
        branchName: data.branchName,
        message: `Switched to branch ${data.branchName} successfully`
      }
    }));
  }

  // 处理用户断开连接
  function handleDisconnect() {
    if (!currentRoomId || !currentUserId) return;

    const room = rooms.get(currentRoomId)!;
    room.users.delete(currentUserId);

    // 通知其他用户
    broadcastToRoom(currentRoomId, currentUserId, {
      type: 'user-leave',
      data: {
        userId: currentUserId
      }
    });

    console.log(`User ${currentUsername} (${currentUserId}) left room ${currentRoomId}. Total users: ${room.users.size}`);

    // 如果房间为空，删除房间
    if (room.users.size === 0) {
      rooms.delete(currentRoomId);
      console.log(`Room ${currentRoomId} deleted (no users left)`);
    }

    currentRoomId = null;
    currentUserId = null;
    currentUsername = null;
  }
});

// 广播消息给房间内其他用户
function broadcastToRoom(roomId: string, senderId: string, message: any) {
  const room = rooms.get(roomId);
  if (!room) return;

  const messageString = JSON.stringify(message);
  
  room.users.forEach((ws, userId) => {
    if (userId !== senderId && ws.readyState === WebSocket.OPEN) {
      ws.send(messageString);
    }
  });
}

// 清理过期版本
function cleanupOldVersions(room: Room) {
  // 保留最近的500个版本
  if (room.versions.length > 500) {
    room.versions = room.versions.slice(0, 500);
  }
}

// 生成随机ID
function generateId(): string {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

// 生成随机颜色
function generateRandomColor(): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
    '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8C471', '#82E0AA', '#F1948A', '#85C1E2', '#D7BDE2',
    '#AED6F1', '#D5DBDB', '#FAD7A0', '#A9DFBF', '#FAD7A0'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// 错误处理
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// 启动服务器
const PORT = process.env.PORT || 8080;

server.listen(PORT, () => {
  console.log(`\n🚀 Solid Collaborative Spreadsheet Server is running!`);
  console.log(`📡 WebSocket server is listening on ws://localhost:${PORT}`);
  console.log(`🌐 HTTP server is listening on http://localhost:${PORT}`);
  console.log(`\n📊 Server Stats:`);
  console.log(`   - Rooms: ${rooms.size}`);
  console.log(`   - Total Users: 0`);
  console.log(`\n💡 Available HTTP endpoints:`);
  console.log(`   - GET /health - Health check`);
  console.log(`   - GET /rooms - List all rooms`);
  console.log(`   - GET /room/:roomId - Get room details`);
  console.log(`\n🎯 Ready to handle collaborative spreadsheet operations!\n`);
});
