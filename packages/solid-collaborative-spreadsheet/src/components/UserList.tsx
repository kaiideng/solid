import { createSignal, createEffect } from 'solid-js';
import { UserService } from '../services/user';
import { User } from '../types';
import './UserList.css';

const UserList = () => {
  const [users, setUsers] = createSignal<User[]>([]);
  const userService = UserService.getInstance();

  createEffect(() => {
    // 监听用户变化
    const updateUsers = () => {
      setUsers(userService.getUsers());
    };

    userService.on('users-changed', updateUsers);
    updateUsers(); // 初始加载

    return () => {
      userService.off('users-changed', updateUsers);
    };
  });

  return (
    <div class="user-list">
      <div class="component-header">在线用户 ({users().length})</div>
      <div class="component-content">
        {users().length === 0 ? (
          <div class="no-users">暂无在线用户</div>
        ) : (
          <ul class="users-list">
            {users().map((user) => (
              <li class="user-item" key={user.id}>
                <div class="user-avatar" style={{ backgroundColor: user.color }}>
                  {user.name.charAt(0)}
                </div>
                <div class="user-info">
                  <div class="user-name">{user.name}</div>
                  {user.cursor && (
                    <div class="user-cursor-position">在 {user.cursor}</div>
                  )}
                </div>
                {user.isCurrent && <div class="current-user-indicator">你</div>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default UserList;
