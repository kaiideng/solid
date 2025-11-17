# Solid Rule Engine Editor

Real-time collaborative dynamic rule engine editor for Solid.

## Features

- **Visual Drag & Drop Interface**: Intuitive UI for composing 1000+ condition nodes
- **Real-time Collaboration**: Sync with 200+ users simultaneously using Yjs
- **Live Rule Generation**: Real-time executable rule expressions
- **User Activity Tracking**: Display node operation trajectories of all users
- **Version Control**: Branch management and cross-branch merging
- **Rule Evolution Graph**: Visualize the history of rule changes
- **High Performance**: Handle 50,000+ rule变更 requests per second

## Installation

```bash
npm install solid-rule-engine-editor
```

## Usage

```tsx
import { RuleEngineEditor } from 'solid-rule-engine-editor';

function App() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <RuleEngineEditor
        onRuleChange={(rule) => console.log('Rule changed:', rule)}
        roomId="my-collaboration-room"
        userId="user-123"
        userName="John Doe"
      />
    </div>
  );
}

export default App;
```

## API

### RuleEngineEditor Props

- `onRuleChange`: Callback when the rule changes
- `roomId`: Collaboration room ID
- `userId`: Unique user ID
- `userName`: User display name
- `initialRule`: Initial rule configuration
- `readOnly`: Read-only mode

## Architecture

### Frontend
- **Solid.js**: Reactive UI framework
- **Yjs**: Real-time collaboration engine
- **WebRTC**: Peer-to-peer communication
- **SVG/Canvas**: Visual node editor

### Backend
- **Node.js**: Server runtime
- **Redis**: Pub/sub and caching
- **PostgreSQL**: Persistent storage
- **WebSocket**: Real-time communication
- **GraphQL**: API layer

## Development

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Build for production
pnpm build

# Run tests
pnpm test
```

## License

MIT
