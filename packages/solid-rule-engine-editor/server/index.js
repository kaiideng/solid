import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import Redis from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

// Initialize Redis for pub/sub and caching
const redis = new Redis();

// HTTP server for handling API requests
const server = createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ message: 'Solid Rule Engine Server' }));
});

// WebSocket server for real-time communication
const wss = new WebSocketServer({ server });

// Connection management
const clients = new Map();

wss.on('connection', (ws) => {
  const clientId = uuidv4();
  clients.set(clientId, ws);
  console.log(`Client connected: ${clientId}`);

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      handleWebSocketMessage(clientId, data);
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    clients.delete(clientId);
    console.log(`Client disconnected: ${clientId}`);
  });
});

// Handle WebSocket messages
async function handleWebSocketMessage(clientId, data) {
  switch (data.type) {
    case 'rule:change':
      await handleRuleChange(data);
      break;
    case 'version:create':
      await handleVersionCreate(data);
      break;
    case 'version:merge':
      await handleVersionMerge(data);
      break;
    case 'history:request':
      await handleHistoryRequest(clientId, data);
      break;
    default:
      console.log('Unknown message type:', data.type);
  }
}

// Handle rule changes with high performance
async function handleRuleChange(data) {
  const { ruleId, changes, userId } = data;
  const timestamp = Date.now();

  // Store changes in Redis for high performance
  await redis.lpush(`rule:changes:${ruleId}`, JSON.stringify({
    changes,
    userId,
    timestamp
  }));

  // Keep only last 10000 changes for performance
  await redis.ltrim(`rule:changes:${ruleId}`, 0, 9999);

  // Publish change to all subscribers
  await redis.publish(`rule:updates:${ruleId}`, JSON.stringify(data));

  console.log(`Handled rule change for ${ruleId}: ${JSON.stringify(changes)}`);
}

// Handle version creation
async function handleVersionCreate(data) {
  const { ruleId, branch, version, changes, userId } = data;
  const versionId = uuidv4();
  const createdAt = Date.now();

  const versionData = {
    id: versionId,
    ruleId,
    branch,
    version,
    changes,
    userId,
    createdAt
  };

  // Store version in Redis
  await redis.hset(`rule:version:${versionId}`, versionData);
  await redis.lpush(`rule:versions:${ruleId}:${branch}`, versionId);

  console.log(`Created version ${version} for rule ${ruleId} on branch ${branch}`);
}

// Handle version merging
async function handleVersionMerge(data) {
  const { ruleId, sourceBranch, targetBranch, userId } = data;
  const mergeId = uuidv4();
  const timestamp = Date.now();

  // Get latest versions from both branches
  const sourceVersionId = await redis.lindex(`rule:versions:${ruleId}:${sourceBranch}`, 0);
  const targetVersionId = await redis.lindex(`rule:versions:${ruleId}:${targetBranch}`, 0);

  if (sourceVersionId && targetVersionId) {
    const sourceVersion = await redis.hgetall(`rule:version:${sourceVersionId}`);
    const targetVersion = await redis.hgetall(`rule:version:${targetVersionId}`);

    // Simple merge strategy - replace target with source
    // In real implementation, use 3-way merge
    const mergeVersionId = uuidv4();
    const mergeVersion = {
      id: mergeVersionId,
      ruleId,
      branch: targetBranch,
      version: `merge-${Date.now()}`,
      changes: { ...sourceVersion.changes },
      userId,
      createdAt: timestamp,
      mergeFrom: sourceBranch,
      mergeTo: targetBranch
    };

    await redis.hset(`rule:version:${mergeVersionId}`, mergeVersion);
    await redis.lpush(`rule:versions:${ruleId}:${targetBranch}`, mergeVersionId);

    console.log(`Merged ${sourceBranch} into ${targetBranch} for rule ${ruleId}`);
  }
}

// Handle history requests
async function handleHistoryRequest(clientId, data) {
  const { ruleId, limit = 50 } = data;
  const client = clients.get(clientId);
  if (!client) return;

  const changes = await redis.lrange(`rule:changes:${ruleId}`, 0, limit - 1);
  const parsedChanges = changes.map(change => JSON.parse(change));

  client.send(JSON.stringify({
    type: 'history:response',
    ruleId,
    changes: parsedChanges
  }));
}

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Solid Rule Engine Server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready for connections`);
});

// Cleanup on exit
process.on('SIGINT', async () => {
  console.log('Shutting down server...');
  await redis.quit();
  server.close();
  wss.close();
  process.exit(0);
});
