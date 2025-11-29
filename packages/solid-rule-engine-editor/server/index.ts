import { WebSocketServer } from 'ws';
import * as Y from 'yjs';
import { setupWSConnection } from './y-websocket-server';
import { Level } from 'level';

// 初始化LevelDB数据库
const db = new Level('./rule-engine-db');

// 存储规则版本
const saveRuleVersion = async (versionId: string, ruleData: any) => {
  await db.put(`version:${versionId}`, JSON.stringify(ruleData));
};

// 获取规则版本
const getRuleVersion = async (versionId: string) => {
  const data = await db.get(`version:${versionId}`);
  return JSON.parse(data as string);
};

// 存储规则演化图谱
const saveRuleEvolution = async (ruleId: string, evolutionData: any) => {
  await db.put(`evolution:${ruleId}`, JSON.stringify(evolutionData));
};

// 获取规则演化图谱
const getRuleEvolution = async (ruleId: string) => {
  const data = await db.get(`evolution:${ruleId}`);
  return JSON.parse(data as string);
};

// 创建WebSocket服务器
const wss = new WebSocketServer({ port: 1234 });

wss.on('connection', (ws, req) => {
  setupWSConnection(ws, req, db);
});

console.log('WebSocket server running on ws://localhost:1234');

// 定期清理旧版本数据
setInterval(async () => {
  const now = Date.now();
  const oneMonthAgo = now - 30 * 24 * 60 * 60 * 1000;

  for await (const [key, value] of db.iterator()) {
    if (key.startsWith('version:')) {
      const versionData = JSON.parse(value as string);
      if (versionData.timestamp < oneMonthAgo) {
        await db.del(key);
      }
    }
  }
}, 24 * 60 * 60 * 1000); // 每天清理一次