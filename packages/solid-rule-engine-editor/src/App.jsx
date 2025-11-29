import { createSignal, createEffect } from 'solid-js';
import RuleEditor from './components/RuleEditor';
import Sidebar from './components/Sidebar';
import { io } from 'socket.io-client';

const App = () => {
  const [socket, setSocket] = createSignal(null);
  const [isConnected, setIsConnected] = createSignal(false);
  const [users, setUsers] = createSignal([]);

  createEffect(() => {
    const newSocket = io('http://localhost:3001');
    setSocket(newSocket);

    newSocket.on('connect', () => {
      setIsConnected(true);
      console.log('Connected to server');
    });

    newSocket.on('disconnect', () => {
      setIsConnected(false);
      console.log('Disconnected from server');
    });

    newSocket.on('users', (connectedUsers) => {
      setUsers(connectedUsers);
    });

    return () => {
      newSocket.close();
    };
  });

  return (
    <div class="w-screen h-screen flex">
      <Sidebar />
      <div class="flex-1">
        <div class="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4">
          <div class="flex items-center space-x-4">
            <h1 class="text-xl font-bold text-gray-800">Rule Engine Editor</h1>
            <div
              class={`px-3 py-1 rounded-full text-xs font-medium ${
                isConnected() ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
              }`}
            >
              {isConnected() ? 'Connected' : 'Disconnected'}
            </div>
          </div>
          <div class="flex items-center space-x-2">
            <span class="text-sm text-gray-600">Online users: {users().length}</span>
          </div>
        </div>
        <RuleEditor />
      </div>
    </div>
  );
};

export default App;
