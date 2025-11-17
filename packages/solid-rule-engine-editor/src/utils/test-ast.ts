import { RuleGenerator } from './ruleGenerator.ts';

// 简单的测试用例
const nodes = [
  {
    id: 'n1',
    type: 'condition',
    properties: { field: 'age', operator: '>', value: 18 },
    position: { x: 50, y: 50 }
  },
  {
    id: 'n2',
    type: 'condition',
    properties: { field: 'salary', operator: '>', value: 50000 },
    position: { x: 50, y: 150 }
  },
  {
    id: 'n3',
    type: 'operator',
    properties: { operator: 'AND' },
    position: { x: 200, y: 100 }
  }
];

const edges = [
  { id: 'e1', source: 'n1', target: 'n3' },
  { id: 'e2', source: 'n2', target: 'n3' }
];

const result = RuleGenerator.generate(nodes, edges);
console.log('Generated AST:', JSON.stringify(result.ast, null, 2));
console.log('Generated Expression:', result.expression);

// 测试执行
const testData = { age: 25, salary: 60000 };
console.log('Test Data:', testData);
console.log('Result:', result.executable(testData));

// 测试不匹配的数据
const testData2 = { age: 25, salary: 40000 };
console.log('Test Data 2:', testData2);
console.log('Result 2:', result.executable(testData2));