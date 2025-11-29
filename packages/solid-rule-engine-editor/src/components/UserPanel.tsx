import { createMemo } from 'solid-js'
import { useCollaborationStore } from '../stores/collaborationStore'
import { useUserStore } from '../stores/userStore'

interface User {
  id: string
  name: string
  color: string
  isActive: boolean
}

const UserPanel = () => {
  const { connectedUsers, userActions } = useCollaborationStore()
  const { currentUser } = useUserStore()
  
  const sortedActions = createMemo(() => {
    return [...userActions].sort((a, b) => b.timestamp - a.timestamp).slice(0, 20)
  })
  
  return (
    <div className="user-panel">
      <h3>在线用户 ({connectedUsers.length})</h3>
      <div className="user-list">
        {connectedUsers.map((user: User) => (
          <div 
            key={user.id} 
            className={`user-item ${user.id === currentUser().id ? 'current-user' : ''}`}
          >
            <div 
              className="user-color-indicator" 
              style={{ backgroundColor: user.color }}
            />
            <span className="user-name">
              {user.name} {user.id === currentUser().id && '(你)'}
            </span>
            <span className={`user-status ${user.isActive ? 'active' : 'inactive'}`}>
              {user.isActive ? '活跃' : '非活跃'}
            </span>
          </div>
        ))}
      </div>
      
      <h4>最近操作</h4>
      <div className="action-history">
        {sortedActions().map((action, index) => {
          const user = connectedUsers.find(u => u.id === action.userId)
          return (
            <div key={index} className="action-item">
              <span className="action-user" style={{ color: user?.color }}>
                {user?.name || '未知用户'}
              </span>
              <span className="action-type">{getActionDescription(action)}</span>
              <span className="action-time">
                {new Date(action.timestamp).toLocaleTimeString()}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const getActionDescription = (action: any) => {
  switch (action.type) {
    case 'addNode':
      return `添加了节点 ${action.node?.label || '未命名'}`
    case 'moveNode':
      return '移动了节点'
    case 'connectNodes':
      return '连接了节点'
    case 'updateRule':
      return '更新了规则'
    default:
      return action.type
  }
}

export default UserPanel