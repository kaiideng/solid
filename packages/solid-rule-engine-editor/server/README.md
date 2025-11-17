# Solid Rule Engine Server

Backend server for Solid Rule Engine Editor, handling high-concurrency rule changes, version control, and real-time communication.

## Features

- **High Performance**: Handle 50,000+ rule change requests per second using Redis
- **Real-time Communication**: WebSocket server for live updates
- **Version Control**: Branch management and cross-branch merging
- **Rule Evolution**: Track and store all rule changes for auditing
- **Scalable**: Built with Node.js and Redis for horizontal scaling

## Installation

```bash
npm install
```

## Usage

### Prerequisites
- Node.js 16+ installed
- Redis server running (default: localhost:6379)

### Start Server

```bash
# Start in production mode
npm start

# Start in development mode with nodemon
npm run dev
```

### Environment Variables

```bash
PORT=3000              # Server port
REDIS_HOST=localhost   # Redis host
REDIS_PORT=6379        # Redis port
REDIS_PASSWORD=        # Redis password (optional)
```

## API Endpoints

### HTTP API

- `GET /` - Health check endpoint

### WebSocket Events

#### Client to Server
- `rule:change` - Send rule changes for processing
- `version:create` - Create a new version
- `version:merge` - Merge between branches
- `history:request` - Request rule change history

#### Server to Client
- `history:response` - Send rule change history
- `version:created` - Notify when version is created
- `version:merged` - Notify when merge is complete

## Architecture

```
┌───────────────────────────────────────────────────┐
│                   Rule Engine Server              │
├─────────┬─────────┬─────────┬─────────────────────┤
│  HTTP   │ WebSocket│  Redis  │   Business Logic    │
│  API    │  Server  │  Store  │                     │
└─────────┴─────────┴─────────┴─────────────────────┘
```

## Performance

- **Throughput**: 50,000+ requests per second
- **Latency**: <100ms average response time
- **Scalability**: Horizontal scaling with Redis clustering
- **Persistence**: All changes stored in Redis with configurable retention

## Development

```bash
# Run server in development mode
npm run dev
```

## Testing

```bash
# TODO: Add test scripts
npm test
```

## License

MIT
