import { RuleEngineEditor } from '../src';

function App() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <RuleEngineEditor
        onRuleChange={(rule) => {
          console.log('Generated Rule Expression:', rule.expression);
          console.log('AST:', rule.ast);
        }}
        roomId="test-room-123"
        userId={`user-${Math.random().toString(36).substr(2, 9)}`}
        userName={`User ${Math.floor(Math.random() * 1000)}`}
        initialRule={{
          nodes: [
            {
              id: 'node-1',
              type: 'condition',
              label: 'Age > 18',
              properties: { field: 'age', operator: '>', value: 18 },
              position: { x: 100, y: 100 }
            },
            {
              id: 'node-2',
              type: 'condition',
              label: 'Salary > 50000',
              properties: { field: 'salary', operator: '>', value: 50000 },
              position: { x: 100, y: 200 }
            },
            {
              id: 'node-3',
              type: 'operator',
              label: 'AND',
              properties: { operator: 'AND' },
              position: { x: 300, y: 150 }
            }
          ],
          edges: [
            { id: 'edge-1', source: 'node-1', target: 'node-3' },
            { id: 'edge-2', source: 'node-2', target: 'node-3' }
          ]
        }}
      />
    </div>
  );
}

export default App;
