import { createStore, createSignal } from 'solid-js'
import { io, Socket } from 'socket.io-client'
import { v4 as uuidv4 } from 'uuid'

interface User {
  id: string
  name: string
  color: string
  isActive: boolean
}

interface UserAction {
  id: string
  userId: string
  type: string
  data: any
  timestamp: number
}

interface CollaborationStore {
  connectedUsers: User[]
  userActions: UserAction[]
  socket: Socket | null
}

export const useCollaborationStore = () => {
  const [state, setState] = createStore<CollaborationStore>({
    connectedUsers: [],
    userActions: [],
    socket: null
  })
  
  // 初始化Socket连接
  const initializeSocket = (): Socket => {
    const socket = io('http://localhost:8000', {
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    })
    
    setState('socket', socket)
    
    // 监听用户连接事件
    socket.on('user:connected', (user: User) => {
      setState('connectedUsers', [...state.connectedUsers, user])
    })
    
    // 监听用户断开事件
    socket.on('user:disconnected', (userId: string) => {
      setState('connectedUsers', state.connectedUsers.filter(u => u.id !== userId))
    })
    
    // 监听用户活动更新
    socket.on('user:activity', (data: { userId: string; isActive: boolean }) => {
      const userIndex = state.connectedUsers.findIndex(u => u.id === data.userId)
      if (userIndex !== -1) {
        setState('connectedUsers', userIndex, 'isActive', data.isActive)
      }
    })
    
    // 监听用户操作广播
    socket.on('action:broadcast', (action: Omit<UserAction, 'id'>) => {
      const newAction: UserAction = {
        ...action,
        id: uuidv4()
      }
      setState('userActions', [...state.userActions, newAction])
      
      // 保持操作历史不超过100条
      if (state.userActions.length > 100) {
        setState('userActions', state.userActions.slice(-100))
      }
    })
    
    // 监听节点添加事件
    socket.on('node:added', (data: any) => {
      // 这个事件会由App组件中的相应处理函数处理
    })
    
    // 监听节点移动事件
    socket.on('node:moved', (data: any) => {
      // 这个事件会由App组件中的相应处理函数处理
    })
    
    // 监听节点连接事件
    socket.on('node:connected', (data: any) => {
      // 这个事件会由App组件中的相应处理函数处理
    })
    
    return socket
  }
  
  // 断开Socket连接
  const disconnectSocket = () => {
    if (state.socket) {
      state.socket.disconnect()
      setState('socket', null)
      setState('connectedUsers', [])
      setState('userActions', [])
    }
  }
  
  // 广播节点添加
  const broadcastNodeAdd = (data: any) => {
    if (state.socket) {
      const action: UserAction = {
        id: uuidv4(),
        userId: data.userId,
        type: 'addNode',
        data,
        timestamp: Date.now()
      }
      state.socket.emit('node:add', action)
    }
  }
  
  // 广播节点移动
  const broadcastNodeMove = (data: any) => {
    if (state.socket) {
      const action: UserAction = {
        id: uuidv4(),
        userId: data.userId,
        type: 'moveNode',
        data,
        timestamp: Date.now()
      }
      state.socket.emit('node:move', action)
    }
  }
  
  // 广播节点连接
  const broadcastNodeConnect = (data: any) => {
    if (state.socket) {
      const action: UserAction = {
        id: uuidv4(),
        userId: data.userId,
        type: 'connectNodes',
        data,
        timestamp: Date.now()
      }
      state.socket.emit('node:connect', action)
    }
  }
  
  // 发送用户活动状态
  const sendUserActivity = (isActive: boolean) => {
    if (state.socket) {
      state.socket.emit('user:activity', { isActive })
    }
  }
  
  // 同步规则变更
  const syncRuleChange = (change: any) => {
    if (state.socket) {
      state.socket.emit('rule:change', change)
    }
  }
  
  return {
    connectedUsers: state.connectedUsers,
    userActions: state.userActions,
    initializeSocket,
    disconnectSocket,
    broadcastNodeAdd,
    broadcastNodeMove,
    broadcastNodeConnect,
    sendUserActivity,
    syncRuleChange
  }
}