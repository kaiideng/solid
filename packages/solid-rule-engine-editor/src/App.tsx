import { createSignal, onMount, onCleanup } from 'solid-js'
import { Socket } from 'socket.io-client'
import EditorCanvas from './components/EditorCanvas'
import Toolbar from './components/Toolbar'
import UserPanel from './components/UserPanel'
import RuleExpressionPanel from './components/RuleExpressionPanel'
import { useRuleStore } from './stores/ruleStore'
import { useUserStore } from './stores/userStore'
import { useCollaborationStore } from './stores/collaborationStore'

const App = () => {
  const { rules, setRules } = useRuleStore()
  const { currentUser } = useUserStore()
  const { connectedUsers, userActions, initializeSocket, disconnectSocket } = useCollaborationStore()
  const [isConnected, setIsConnected] = createSignal(false)

  onMount(() => {
    // 初始化socket连接
    const socket = initializeSocket()
    
    // 监听连接状态
    socket.on('connect', () => {
      setIsConnected(true)
      console.log('已连接到协作服务器')
    })
    
    socket.on('disconnect', () => {
      setIsConnected(false)
      console.log('与协作服务器断开连接')
    })
    
    // 加载初始规则数据
    fetch('/api/rules')
      .then(res => res.json())
      .then(data => setRules(data))
      .catch(err => console.error('加载规则失败:', err))
  })

  onCleanup(() => {
    disconnectSocket()
  })

  return (
    <div className="app">
      <header className="app-header">
        <h1>Solid 规则引擎编辑器</h1>
        <div className="connection-status">
          连接状态: <span className={isConnected() ? 'connected' : 'disconnected'}>
            {isConnected() ? '已连接' : '断开连接'}
          </span>
        </div>
      </header>
      
      <div className="app-layout">
        <Toolbar />
        
        <main className="editor-main">
          <EditorCanvas />
          <div className="editor-sidebars">
            <RuleExpressionPanel />
            <UserPanel />
          </div>
        </main>
      </div>
    </div>
  )
}

export default App