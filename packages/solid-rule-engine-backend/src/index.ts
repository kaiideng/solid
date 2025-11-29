import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(cors());
app.use(express.json());

interface User {
  id: string;
  name: string;
}

const users: Map<string, User> = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Generate a random name for the user
  const randomName = `User ${Math.floor(Math.random() * 1000)}`;
  const user: User = { id: socket.id, name: randomName };
  users.set(socket.id, user);

  // Send current users to the new user
  socket.emit('users', Array.from(users.values()));

  // Notify all users about the new user
  socket.broadcast.emit('user:joined', user);

  // Handle node changes
  socket.on('node:add', (node) => {
    socket.broadcast.emit('node:add', node);
  });

  socket.on('node:update', (node) => {
    socket.broadcast.emit('node:update', node);
  });

  socket.on('node:remove', (nodeId) => {
    socket.broadcast.emit('node:remove', nodeId);
  });

  // Handle edge changes
  socket.on('edge:add', (edge) => {
    socket.broadcast.emit('edge:add', edge);
  });

  socket.on('edge:update', (edge) => {
    socket.broadcast.emit('edge:update', edge);
  });

  socket.on('edge:remove', (edgeId) => {
    socket.broadcast.emit('edge:remove', edgeId);
  });

  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    users.delete(socket.id);
    io.emit('user:left', socket.id);
  });
});

const PORT = process.env.PORT || 3002;

server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
