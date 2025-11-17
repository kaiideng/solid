// Node types export
export type NodeType = 
  | 'condition'
  | 'action'
  | 'operator'
  | 'value'
  | 'group';

export interface Position {
  x: number;
  y: number;
}

export interface NodeData {
  id: string;
  type: NodeType;
  label: string;
  properties: Record<string, any>;
  position: Position;
  parentId?: string;
}

export interface EdgeData {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface RuleData {
  id: string;
  name: string;
  description: string;
  nodes: NodeData[];
  edges: EdgeData[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserData {
  id: string;
  name: string;
  color: string;
  cursorPosition?: Position;
  lastActive: Date;
}

export interface OperationTrajectory {
  id: string;
  userId: string;
  userName: string;
  action: 'add' | 'update' | 'delete';
  elementType: 'node' | 'edge';
  elementId: string;
  timestamp: Date;
  data: any;
}

export interface RuleVersion {
  id: string;
  ruleId: string;
  version: string;
  branch: string;
  changes: string;
  userId: string;
  createdAt: Date;
}

export interface RuleEvolutionNode {
  id: string;
  versionId: string;
  timestamp: Date;
  userId: string;
  type: 'change' | 'merge' | 'branch';
  description: string;
  parentIds: string[];
}

export interface RuleEvolutionGraph {
  nodes: RuleEvolutionNode[];
  edges: { id: string; source: string; target: string }[];
}
