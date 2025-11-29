import { WebSocket } from 'ws';
import * as Y from 'yjs';
import { Level } from 'level';
import { SyncProtocolMessage } from 'y-protocols/sync';
import { AwarenessProtocolMessage } from 'y-protocols/awareness';
import { encoding, decoding } from 'lib0';

const docs = new Map<string, Y.Doc>();

const messageSync = 0;
const messageAwareness = 1;

const setupWSConnection = (ws: WebSocket, req: any, db: Level) => {
  const docName = req.url?.slice(1) || 'default';
  let doc = docs.get(docName);

  if (!doc) {
    doc = new Y.Doc();
    docs.set(docName, doc);

    // 从数据库加载文档
    db.get(`doc:${docName}`)
      .then((data) => {
        const binaryData = new Uint8Array(JSON.parse(data as string));
        Y.applyUpdate(doc, binaryData);
      })
      .catch(() => {
        console.log(`Creating new document ${docName}`);
      });

    // 监听文档变化并保存到数据库
    doc.on('update', (update) => {
      db.put(`doc:${docName}`, JSON.stringify(Array.from(update)));
    });
  }

  const awareness = new Y.Awareness(doc);

  ws.on('message', (message: Buffer) => {
    const encoder = encoding.createEncoder();
    const decoder = decoding.createDecoder(new Uint8Array(message));
    const messageType = decoding.readVarUint(decoder);

    switch (messageType) {
      case messageSync:
        SyncProtocolMessage.readSyncMessage(decoder, encoder, doc, ws);
        if (encoding.length(encoder) > 1) {
          ws.send(encoding.toUint8Array(encoder));
        }
        break;
      case messageAwareness:
        AwarenessProtocolMessage.applyAwarenessUpdate(awareness, decoding.readVarUint8Array(decoder), ws);
        break;
    }
  });

  ws.on('close', () => {
    awareness.setLocalStateField('online', false);
  });

  // 发送初始同步数据
  const encoder = encoding.createEncoder();
  encoding.writeVarUint(encoder, messageSync);
  SyncProtocolMessage.writeSyncStep1(encoder, doc);
  ws.send(encoding.toUint8Array(encoder));

  const awarenessStates = awareness.getStates();
  if (awarenessStates.size > 0) {
    const encoder = encoding.createEncoder();
    encoding.writeVarUint(encoder, messageAwareness);
    encoding.writeVarUint8Array(encoder, AwarenessProtocolMessage.encodeAwarenessUpdate(awareness, Array.from(awarenessStates.keys())));
    ws.send(encoding.toUint8Array(encoder));
  }
};

export { setupWSConnection };