import type { UserData, OperationTrajectory } from '../types';

interface UserPanelProps {
  users: UserData[];
  trajectories: OperationTrajectory[];
}

export function UserPanel(props: UserPanelProps) {
  return (
    <div class="user-panel">
      <style>
        {`
          .user-panel {
            padding: 20px;
            flex: 1;
            overflow-y: auto;
          }
          .panel-section {
            margin-bottom: 25px;
          }
          .section-title {
            font-size: 16px;
            font-weight: 600;
            margin-bottom: 12px;
            color: #2c3e50;
          }
          .users-list {
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .user-item {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px;
            background-color: #f5f5f5;
            border-radius: 4px;
            font-size: 14px;
          }
          .user-color {
            width: 16px;
            height: 16px;
            border-radius: 50%;
          }
          .user-name {
            font-weight: 500;
          }
          .user-status {
            font-size: 12px;
            color: #7f8c8d;
          }
          .trajectories-list {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }
          .trajectory-item {
            padding: 8px;
            background-color: #fafafa;
            border-left: 3px solid #3498db;
            border-radius: 0 4px 4px 0;
            font-size: 12px;
          }
          .trajectory-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 4px;
          }
          .trajectory-user {
            font-weight: 600;
            color: #2c3e50;
          }
          .trajectory-time {
            color: #7f8c8d;
          }
          .trajectory-action {
            color: #3498db;
            font-weight: 500;
          }
          .trajectory-detail {
            color: #555;
          }
        `}
      </style>

      <div class="panel-section">
        <div class="section-title">Online Users ({props.users.length})</div>
        <div class="users-list">
          {props.users.map(user => (
            <div key={user.id} class="user-item">
              <div class="user-color" style={{ backgroundColor: user.color }} />
              <div class="user-name">{user.name}</div>
              <div class="user-status">
                Active {new Date(user.lastActive).toLocaleTimeString()}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div class="panel-section">
        <div class="section-title">Recent Activity</div>
        <div class="trajectories-list">
          {props.trajectories.slice().reverse().slice(0, 10).map(trajectory => (
            <div key={trajectory.id} class="trajectory-item">
              <div class="trajectory-header">
                <span class="trajectory-user">{trajectory.userName}</span>
                <span class="trajectory-time">
                  {new Date(trajectory.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div>
                <span class="trajectory-action">{trajectory.action.toUpperCase()}</span>
                <span class="trajectory-detail">
                  {trajectory.elementType} {trajectory.elementId.slice(-8)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
