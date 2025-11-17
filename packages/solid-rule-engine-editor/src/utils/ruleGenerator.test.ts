import { describe, expect, test } from 'vitest';
import { RuleGenerator } from './ruleGenerator';

describe('RuleGenerator', () => {
  test('should generate correct rule expression from nodes and edges', () => {
    const nodes: any[] = [
      {
        id: 'node-1',
        type: 'condition' as const,
        label: 'Age > 18',
        properties: { field: 'age', operator: '>', value: 18 },
        position: { x: 100, y: 100 }
      },
      {
        id: 'node-2',
        type: 'condition' as const,
        label: 'Salary > 50000',
        properties: { field: 'salary', operator: '>', value: 50000 },
        position: { x: 100, y: 200 }
      },
      {
        id: 'node-3',
        type: 'operator' as const,
        label: 'AND',
        properties: { operator: 'AND' },
        position: { x: 300, y: 150 }
      }
    ];

    const edges = [
      { id: 'edge-1', source: 'node-1', target: 'node-3' },
      { id: 'edge-2', source: 'node-2', target: 'node-3' }
    ];

    const result = RuleGenerator.generate(nodes, edges);
    console.log('Generated expression:', result.expression);
    
    // The exact output depends on the AST structure, but it should contain both conditions
    expect(result.expression).toContain('age');
    expect(result.expression).toContain('>');
    expect(result.expression).toContain('18');
    expect(result.expression).toContain('salary');
    expect(result.expression).toContain('50000');
  });

  test('should correctly execute generated rule', () => {
    const nodes = [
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
        label: 'Status = active',
        properties: { field: 'status', operator: '===', value: 'active' },
        position: { x: 100, y: 200 }
      },
      {
        id: 'node-3',
        type: 'operator',
        label: 'AND',
        properties: { operator: 'AND' },
        position: { x: 300, y: 150 }
      }
    ];

    const edges = [
      { id: 'edge-1', source: 'node-1', target: 'node-3' },
      { id: 'edge-2', source: 'node-2', target: 'node-3' }
    ];

    const result = RuleGenerator.generate(nodes, edges);
    console.log('Generated AST:', JSON.stringify(result.ast, null, 2));
    const executable = result.executable;

    // Test with matching data
    const matchData = { age: 25, status: 'active', salary: 60000 };
    expect(executable(matchData)).toBe(true);

    // Test with non-matching data (age too young)
    const noMatchData1 = { age: 17, status: 'active', salary: 60000 };
    expect(executable(noMatchData1)).toBe(false);

    // Test with non-matching data (status is inactive)
    const noMatchData2 = { age: 25, status: 'inactive', salary: 60000 };
    console.log('Testing noMatchData2:', noMatchData2);
    console.log('Result:', executable(noMatchData2));
    expect(executable(noMatchData2)).toBe(false);
  });

  test('should handle complex rule structures', () => {
    const nodes = [
      {
        id: 'n1',
        type: 'condition',
        label: 'A > 5',
        properties: { field: 'a', operator: '>', value: 5 },
        position: { x: 50, y: 50 }
      },
      {
        id: 'n2',
        type: 'condition',
        label: 'B < 10',
        properties: { field: 'b', operator: '<', value: 10 },
        position: { x: 50, y: 150 }
      },
      {
        id: 'n3',
        type: 'condition',
        label: 'C = true',
        properties: { field: 'c', operator: '==', value: true },
        position: { x: 50, y: 250 }
      },
      {
        id: 'n4',
        type: 'operator',
        label: 'AND',
        properties: { operator: 'AND' },
        position: { x: 200, y: 100 }
      },
      {
        id: 'n5',
        type: 'operator',
        label: 'OR',
        properties: { operator: 'OR' },
        position: { x: 350, y: 175 }
      }
    ];

    const edges = [
      { id: 'e1', source: 'n1', target: 'n4' },
      { id: 'e2', source: 'n2', target: 'n4' },
      { id: 'e3', source: 'n4', target: 'n5' },
      { id: 'e4', source: 'n3', target: 'n5' }
    ];

    const result = RuleGenerator.generate(nodes, edges);
    console.log('Generated AST:', JSON.stringify(result.ast, null, 2));
    const executable = result.executable;

    // Test different scenarios
    expect(executable({ a: 6, b: 8, c: false })).toBe(true);  // A and B are true
    expect(executable({ a: 4, b: 8, c: true })).toBe(true);   // C is true
    expect(executable({ a: 6, b: 11, c: true })).toBe(true);  // A and C are true
    expect(executable({ a: 4, b: 11, c: false })).toBe(false); // None are true
  });
});
