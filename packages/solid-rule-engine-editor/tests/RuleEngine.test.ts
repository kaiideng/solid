import { describe, it, expect } from 'vitest';
import RuleEngine from '../src/services/RuleEngine';

describe('RuleEngine', () => {
  it('should validate a valid rule structure', () => {
    const nodes = [
      { id: '1', type: 'and', data: { label: 'AND' } },
      { id: '2', type: 'condition', data: { label: '条件1' } },
      { id: '3', type: 'condition', data: { label: '条件2' } },
    ];

    const edges = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e1-3', source: '1', target: '3' },
    ];

    const result = RuleEngine.validateRule(nodes, edges);
    expect(result).toBe(true);
  });

  it('should invalidate an invalid rule structure', () => {
    const nodes = [
      { id: '1', type: 'and', data: { label: 'AND' } },
      { id: '2', type: 'condition', data: { label: '条件1' } },
      { id: '3', type: 'condition', data: { label: '条件2' } },
    ];

    const edges = [
      { id: 'e1-2', source: '1', target: '2' },
    ];

    const result = RuleEngine.validateRule(nodes, edges);
    expect(result).toBe(false);
  });

  it('should execute a simple AND rule', () => {
    const nodes = [
      { id: '1', type: 'and', data: { label: 'AND' } },
      { id: '2', type: 'condition', data: { label: '条件1' } },
      { id: '3', type: 'condition', data: { label: '条件2' } },
    ];

    const edges = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e1-3', source: '1', target: '3' },
    ];

    const result = RuleEngine.executeRule(nodes, edges);
    expect(typeof result).toBe('boolean');
  });

  it('should execute a simple OR rule', () => {
    const nodes = [
      { id: '1', type: 'or', data: { label: 'OR' } },
      { id: '2', type: 'condition', data: { label: '条件1' } },
      { id: '3', type: 'condition', data: { label: '条件2' } },
    ];

    const edges = [
      { id: 'e1-2', source: '1', target: '2' },
      { id: 'e1-3', source: '1', target: '3' },
    ];

    const result = RuleEngine.executeRule(nodes, edges);
    expect(typeof result).toBe('boolean');
  });

  it('should execute a simple NOT rule', () => {
    const nodes = [
      { id: '1', type: 'not', data: { label: 'NOT' } },
      { id: '2', type: 'condition', data: { label: '条件1' } },
    ];

    const edges = [
      { id: 'e1-2', source: '1', target: '2' },
    ];

    const result = RuleEngine.executeRule(nodes, edges);
    expect(typeof result).toBe('boolean');
  });
});