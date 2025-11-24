import { createSignal } from 'solid-js';
import { RuleEngineEditor } from './src/index';
import { Rule, Node, Connection } from './src/types';

// Initial rule data
const initialRule: Rule = {
  id: 'rule-1',
  name: 'Sample Rule',
  description: 'A sample rule with some nodes',
  nodes: [
    {
      id: 'node-1',
      type: 'condition',
      name: 'Condition 1',
      position: { x: 200, y: 100 },
      inputs: [{ id: 'in-1', name: 'Input', type: 'boolean' }],
      outputs: [{ id: 'out-1', name: 'Output', type: 'boolean' }],
      properties: {},
      user: 'user-1',
      timestamp: new Date().toISOString()
    },
    {
      id: 'node-2',
      type: 'action',
      name: 'Action 1',
      position: { x: 500, y: 100 },
      inputs: [{ id: 'in-2', name: 'Input', type: 'boolean' }],
      outputs: [],
      properties: {},
      user: 'user-2',
      timestamp: new Date().toISOString()
    }
  ],
  connections: [
    {
      id: 'conn-1',
      fromNodeId: 'node-1',
      toNodeId: 'node-2',
      fromPort: 'out-1',
      toPort: 'in-2'
    }
  ],
  version: '1.0.0',
  user: 'user-1',
  timestamp: new Date().toISOString()
};

// Sample users for real-time collaboration
const users = {
  'user-1': { id: 'user-1', name: 'Alice', color: '#ff6b6b' },
  'user-2': { id: 'user-2', name: 'Bob', color: '#4ecdc4' },
  'user-3': { id: 'user-3', name: 'Charlie', color: '#45b7d1' }
};

const App = () => {
  const [rule, setRule] = createSignal(initialRule);
  
  const handleRuleChange = (updatedRule: Rule) => {
    setRule(updatedRule);
    console.log('Rule updated:', updatedRule);
  };

  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <h1 style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, background: 'white', padding: '10px 20px', borderRadius: '0 0 10px 10px', boxShadow: '0 2px 5px rgba(0,0,0,0.2)' }}>
        Solid Rule Engine Editor
      </h1>
      <RuleEngineEditor 
        rule={rule()} 
        onRuleChange={handleRuleChange} 
        users={users} 
      />
    </div>
  );
};

export default App;