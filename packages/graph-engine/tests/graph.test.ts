/**
 * @genesis/graph-engine tests
 * ===========================
 * Coverage: TypedPropertyGraph lifecycle, pattern matching,
 * adjacency indexing, immutability, serialization.
 */
import { describe, it, expect } from 'vitest';
import { TypedPropertyGraph, findMatches } from '../src/index';

describe('TypedPropertyGraph construction', () => {
  it('creates an empty graph', () => {
    const g = TypedPropertyGraph.empty();
    expect(g.nodeCount).toBe(0);
    expect(g.edgeCount).toBe(0);
    expect(g.revision).toBe(0);
  });

  it('addNode returns a new graph with the node', () => {
    const g0 = TypedPropertyGraph.empty();
    const g1 = g0.addNode('intent', { confidence: 8 }, 'n1');
    expect(g0.nodeCount).toBe(0);
    expect(g1.nodeCount).toBe(1);
    expect(g1.getNode('n1')?.type).toBe('intent');
    expect(g1.revision).toBe(1);
  });

  it('addEdge connects two nodes, indexes adjacency', () => {
    const g = TypedPropertyGraph.empty()
      .addNode('intent', {}, 'a')
      .addNode('goal', {}, 'b')
      .addEdge('a', 'b', 'enables', { weight: 0.9 }, 'e1');
    expect(g.edgeCount).toBe(1);
    expect(g.outgoingOf('a').map(e => e.id)).toEqual(['e1']);
    expect(g.incomingOf('b').map(e => e.id)).toEqual(['e1']);
  });

  it('addEdge rejects missing source', () => {
    expect(() => TypedPropertyGraph.empty().addEdge('missing', 'b', 'rel')).toThrow(/Missing source/);
  });

  it('addNode preserves existing edges (regression)', () => {
    const g = TypedPropertyGraph.empty()
      .addNode('a', {}, 'p')
      .addNode('b', {}, 'q')
      .addEdge('p', 'q', 'rel')
      .addNode('c', {}, 'r');
    expect(g.edgeCount).toBe(1);
    expect(g.outgoingOf('p').length).toBe(1);
    expect(g.incomingOf('q').length).toBe(1);
  });

  it('addNode with duplicate id throws', () => {
    const g = TypedPropertyGraph.empty().addNode('a', {}, 'p');
    expect(() => g.addNode('b', {}, 'p')).toThrow(/Duplicate node id/);
  });

  it('addEdge with duplicate id throws', () => {
    const g = TypedPropertyGraph.empty().addNode('a', {}, 'p').addNode('b', {}, 'q').addEdge('p', 'q', 'rel', {}, 'e_existing');
    expect(() => g.addEdge('p', 'q', 'rel2', {}, 'e_existing')).toThrow(/Duplicate edge id/);
  });

  it('removeNode also removes incident edges', () => {
    const g = TypedPropertyGraph.empty()
      .addNode('a-type', {}, 'a')
      .addNode('b-type', {}, 'b')
      .addEdge('a', 'b', 'x');
    expect(g.removeNode('b').edgeCount).toBe(0);
  });
});

describe('findMatches (subgraph isomorphism)', () => {
  it('returns empty when pattern node type absent', () => {
    const host = TypedPropertyGraph.empty().addNode('goal', {}, 'g1');
    const pattern = TypedPropertyGraph.empty().addNode('intent', {}, 'p');
    expect(findMatches(pattern, host)).toEqual([]);
  });

  it('finds matches for 3 nodes of same type', () => {
    const host = TypedPropertyGraph.empty()
      .addNode('x', {}, 'a').addNode('x', {}, 'b').addNode('x', {}, 'c');
    const pattern = TypedPropertyGraph.empty().addNode('x', {}, 'p');
    expect(findMatches(pattern, host).length).toBe(3);
  });

  it('finds no match when edge label absent', () => {
    const host = TypedPropertyGraph.empty()
      .addNode('a', {}, 'p').addNode('b', {}, 'q').addEdge('p', 'q', 'depends');
    const pattern = TypedPropertyGraph.empty()
      .addNode('a', {}, 'x').addNode('b', {}, 'y').addEdge('x', 'y', 'requires');
    expect(findMatches(pattern, host)).toEqual([]);
  });

  it('finds a two-node edge pattern in a host graph', () => {
    const host = TypedPropertyGraph.empty()
      .addNode('a', {}, 'p').addNode('b', {}, 'q').addEdge('p', 'q', 'depends');
    const pattern = TypedPropertyGraph.empty()
      .addNode('a', {}, 'x').addNode('b', {}, 'y').addEdge('x', 'y', 'depends');
    const matches = findMatches(pattern, host);
    expect(matches.length).toBe(1);
    expect(matches[0]!.nodes.get('x')).toBe('p');
    expect(matches[0]!.nodes.get('y')).toBe('q');
  });

  it('deep-equality matching for nested attributes', () => {
    const host = TypedPropertyGraph.empty()
      .addNode('a', { config: { retries: 3, fallback: true } }, 'p')
      .addNode('b', { tags: ['x', 'y'] }, 'q')
      .addEdge('p', 'q', 'rel');
    const pattern = TypedPropertyGraph.empty()
      .addNode('a', { config: { retries: 3, fallback: true } }, 'x')
      .addNode('b', { tags: ['x', 'y'] }, 'y')
      .addEdge('x', 'y', 'rel');
    expect(findMatches(pattern, host, { allowAttributeMismatch: false }).length).toBe(1);
  });

  it('rejects structurally-different nested attributes', () => {
    const host = TypedPropertyGraph.empty()
      .addNode('a', { config: { retries: 3 } }, 'p')
      .addNode('b', {}, 'q')
      .addEdge('p', 'q', 'rel');
    const pattern = TypedPropertyGraph.empty()
      .addNode('a', { config: { retries: 4 } }, 'x')
      .addNode('b', {}, 'y')
      .addEdge('x', 'y', 'rel');
    expect(findMatches(pattern, host, { allowAttributeMismatch: false }).length).toBe(0);
  });

  it('respects limit option', () => {
    let host = TypedPropertyGraph.empty();
    for (let i = 0; i < 10; i++) host = host.addNode('x', {}, `h${i}`);
    const pattern = TypedPropertyGraph.empty().addNode('x', {}, 'p');
    expect(findMatches(pattern, host, { limit: 5 }).length).toBe(5);
  });
});

describe('TypedPropertyGraph serialization', () => {
  it('round-trips through JSON', () => {
    const g = TypedPropertyGraph.empty()
      .addNode('intent', { c: 8 }, 'n1')
      .addNode('goal', {}, 'n2')
      .addEdge('n1', 'n2', 'yields');
    const g2 = TypedPropertyGraph.fromJSON(g.toJSON());
    expect(g2.nodeCount).toBe(2);
    expect(g2.edgeCount).toBe(1);
    expect(g.structurallyEqual(g2)).toBe(true);
  });
});
