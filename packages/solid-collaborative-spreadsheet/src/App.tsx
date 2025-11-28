import { createSignal, onMount, onCleanup } from 'solid-js';
import Spreadsheet from './components/Spreadsheet.tsx';
import UserList from './components/UserList.tsx';
import FormulaInspector from './components/FormulaInspector.tsx';
import VersionControl from './components/VersionControl.tsx';
import { SocketService } from './services/socket.ts';
import { StoreService } from './services/store.ts';
import { UserService } from './services/user.ts';

const App = () => {
  const [isConnected, setIsConnected] = createSignal(false);
  const [currentUser, setCurrentUser] = createSignal<string | null>(null);

  onMount(async () => {
    // 初始化服务
    const socketService = SocketService.getInstance();
    const storeService = StoreService.getInstance();
    const userService = UserService.getInstance();

    // 连接到WebSocket服务器
    try {
      await socketService.connect('ws://localhost:8080');
      setIsConnected(true);

      // 生成随机用户名
      const username = `User_${Math.floor(Math.random() * 1000)}`;
      setCurrentUser(username);
      userService.setCurrentUser(username);

      // 加入房间
      socketService.emit('join', { roomId: 'default', username });

    } catch (error) {
      console.error('Failed to connect:', error);
    }
  });

  onCleanup(() => {
    SocketService.getInstance().disconnect();
  });

  return (
    <div class="app-container">
      <header class="app-header">
        <h1>Solid Collaborative Spreadsheet</h1>
        <div class="header-status">
          <span class={`connection-status ${isConnected() ? 'connected' : 'disconnected'}`}>
            {isConnected() ? 'Connected' : 'Disconnected'}
          </span>
          {currentUser() && <span class="current-user">{currentUser()}</span>}
        </div>
      </header>

      <div class="app-content">
        <div class="main-content">
          <Spreadsheet />
        </div>

        <aside class="sidebar">
          <UserList />
          <FormulaInspector />
          <VersionControl />
        </aside>
      </div>
    </div>
  );
};

export default App;
