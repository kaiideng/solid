import * as Y from 'yjs';
import { WebrtcProvider } from 'y-webrtc';
import type { NodeData, EdgeData, UserData, OperationTrajectory } from '../types';

export class CollaborationManager {
  private ydoc: Y.Doc;
  private provider: WebrtcProvider;
  private yNodes: Y.Array<Y.Map<any>>;
  private yEdges: Y.Array<Y.Map<any>>;
  private yUsers: Y.Map<Y.Map<any>>;
  private yTrajectories: Y.Array<Y.Map<any>>;
  private userId: string;
  private userName: string;

  constructor(roomId: string, userId: string, userName: string) {
    this.userId = userId;
    this.userName = userName;

    // Initialize Yjs document
    this.ydoc = new Y.Doc();

    // Create shared data structures
    this.yNodes = this.ydoc.getArray('nodes');
    this.yEdges = this.ydoc.getArray('edges');
    this.yUsers = this.ydoc.getMap('users');
    this.yTrajectories = this.ydoc.getArray('trajectories');

    // Initialize WebRTC provider
    this.provider = new WebrtcProvider(roomId, this.ydoc, {
      signaling: [
        'wss://y-webrtc-signaling-eu.herokuapp.com',
        'wss://y-webrtc-signaling-us.herokuapp.com'
      ]
    });

    // Register user
    this.registerUser();

    // Clean up on disconnect
    window.addEventListener('beforeunload', () => {
      this.unregisterUser();
    });
  }

  private registerUser() {
    const userMap = new Y.Map();
    userMap.set('id', this.userId);
    userMap.set('name', this.userName);
    userMap.set('color', this.generateRandomColor());
    userMap.set('lastActive', new Date().toISOString());
    this.yUsers.set(this.userId, userMap);
  }

  private unregisterUser() {
    this.yUsers.delete(this.userId);
    this.provider.destroy();
  }

  private generateRandomColor(): string {
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
      color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
  }

  public updateCursorPosition(x: number, y: number) {
    const user = this.yUsers.get(this.userId);
    if (user) {
      user.set('cursorPosition', { x, y });
      user.set('lastActive', new Date().toISOString());
    }
  }

  public addNode(node: NodeData) {
    const yNode = new Y.Map();
    Object.entries(node).forEach(([key, value]) => {
      yNode.set(key, value);
    });
    this.yNodes.push([yNode]);
    this.addTrajectory('add', 'node', node.id, node);
  }

  public updateNode(nodeId: string, updates: Partial<NodeData>) {
    const index = this.yNodes.toArray().findIndex(n => n.get('id') === nodeId);
    if (index !== -1) {
      const yNode = this.yNodes.get(index);
      Object.entries(updates).forEach(([key, value]) => {
        yNode.set(key, value);
      });
      this.addTrajectory('update', 'node', nodeId, updates);
    }
  }

  public deleteNode(nodeId: string) {
    const index = this.yNodes.toArray().findIndex(n => n.get('id') === nodeId);
    if (index !== -1) {
      this.yNodes.delete(index, 1);
      this.addTrajectory('delete', 'node', nodeId, { id: nodeId });
    }

    // Also delete connected edges
    const edges = this.yEdges.toArray();
    for (let i = edges.length - 1; i >= 0; i--) {
      const edge = edges[i];
      if (edge.get('source') === nodeId || edge.get('target') === nodeId) {
        this.yEdges.delete(i, 1);
        this.addTrajectory('delete', 'edge', edge.get('id'), { id: edge.get('id') });
      }
    }
  }

  public addEdge(edge: EdgeData) {
    const yEdge = new Y.Map();
    Object.entries(edge).forEach(([key, value]) => {
      yEdge.set(key, value);
    });
    this.yEdges.push([yEdge]);
    this.addTrajectory('add', 'edge', edge.id, edge);
  }

  public updateEdge(edgeId: string, updates: Partial<EdgeData>) {
    const index = this.yEdges.toArray().findIndex(e => e.get('id') === edgeId);
    if (index !== -1) {
      const yEdge = this.yEdges.get(index);
      Object.entries(updates).forEach(([key, value]) => {
        yEdge.set(key, value);
      });
      this.addTrajectory('update', 'edge', edgeId, updates);
    }
  }

  public deleteEdge(edgeId: string) {
    const index = this.yEdges.toArray().findIndex(e => e.get('id') === edgeId);
    if (index !== -1) {
      this.yEdges.delete(index, 1);
      this.addTrajectory('delete', 'edge', edgeId, { id: edgeId });
    }
  }

  private addTrajectory(
    action: 'add' | 'update' | 'delete',
    elementType: 'node' | 'edge',
    elementId: string,
    data: any
  ) {
    const trajectory = new Y.Map();
    trajectory.set('id', `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`);
    trajectory.set('userId', this.userId);
    trajectory.set('userName', this.userName);
    trajectory.set('action', action);
    trajectory.set('elementType', elementType);
    trajectory.set('elementId', elementId);
    trajectory.set('timestamp', new Date().toISOString());
    trajectory.set('data', data);
    this.yTrajectories.push([trajectory]);

    // Keep only last 1000 trajectories for performance
    if (this.yTrajectories.length > 1000) {
      this.yTrajectories.delete(0, this.yTrajectories.length - 1000);
    }
  }

  public onNodesChange(callback: (nodes: NodeData[]) => void) {
    this.yNodes.observe(() => {
      callback(this.getNodes());
    });
  }

  public onEdgesChange(callback: (edges: EdgeData[]) => void) {
    this.yEdges.observe(() => {
      callback(this.getEdges());
    });
  }

  public onUsersChange(callback: (users: UserData[]) => void) {
    this.yUsers.observe(() => {
      callback(this.getUsers());
    });
  }

  public onTrajectoriesChange(callback: (trajectories: OperationTrajectory[]) => void) {
    this.yTrajectories.observe(() => {
      callback(this.getTrajectories());
    });
  }

  public getNodes(): NodeData[] {
    return this.yNodes.toArray().map(yNode => ({
      id: yNode.get('id'),
      type: yNode.get('type'),
      label: yNode.get('label'),
      properties: yNode.get('properties'),
      position: yNode.get('position'),
      parentId: yNode.get('parentId')
    }));
  }

  public getEdges(): EdgeData[] {
    return this.yEdges.toArray().map(yEdge => ({
      id: yEdge.get('id'),
      source: yEdge.get('source'),
      target: yEdge.get('target'),
      sourceHandle: yEdge.get('sourceHandle'),
      targetHandle: yEdge.get('targetHandle')
    }));
  }

  public getUsers(): UserData[] {
    return Array.from(this.yUsers.entries()).map(([_, yUser]) => ({
      id: yUser.get('id'),
      name: yUser.get('name'),
      color: yUser.get('color'),
      cursorPosition: yUser.get('cursorPosition'),
      lastActive: new Date(yUser.get('lastActive'))
    }));
  }

  public getTrajectories(): OperationTrajectory[] {
    return this.yTrajectories.toArray().map(yTraj => ({
      id: yTraj.get('id'),
      userId: yTraj.get('userId'),
      userName: yTraj.get('userName'),
      action: yTraj.get('action'),
      elementType: yTraj.get('elementType'),
      elementId: yTraj.get('elementId'),
      timestamp: new Date(yTraj.get('timestamp')),
      data: yTraj.get('data')
    }));
  }

  public destroy() {
    this.unregisterUser();
    this.provider.destroy();
    this.ydoc.destroy();
  }
}
