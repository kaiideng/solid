import { createStore } from 'solid-js'
import { v4 as uuidv4 } from 'uuid'

interface User {
  id: string
  name: string
  color: string
}

export const useUserStore = () => {
  // 生成随机用户信息
  const generateRandomName = () => {
    const adjectives = ['快乐的', '聪明的', '勇敢的', '友好的', '创意的', '耐心的', '热情的', '幽默的']
    const nouns = ['开发者', '设计师', '分析师', '工程师', '架构师', '测试员', '产品经理', '用户体验师']
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)]
    const noun = nouns[Math.floor(Math.random() * nouns.length)]
    return `${adj}${noun}`
  }
  
  const generateRandomColor = () => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FECA57',
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9'
    ]
    return colors[Math.floor(Math.random() * colors.length)]
  }
  
  const [currentUser] = createStore<User>({
    id: uuidv4(),
    name: generateRandomName(),
    color: generateRandomColor()
  })
  
  // 更新用户信息
  const updateUserInfo = (updates: Partial<User>) => {
    Object.assign(currentUser, updates)
  }
  
  return {
    currentUser,
    updateUserInfo
  }
}