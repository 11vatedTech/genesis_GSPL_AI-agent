import type { MatchCandidate } from './types';

export interface SelectableMatch {
  ruleId: string;
  priority: number;
  matchIds: string[];
}

export function compareSelectable(a: SelectableMatch, b: SelectableMatch): number {
  if (a.priority !== b.priority) return b.priority - a.priority;
  if (a.ruleId !== b.ruleId) return a.ruleId < b.ruleId ? -1 : 1;
  const len = Math.max(a.matchIds.length, b.matchIds.length);
  for (let i = 0; i < len; i++) {
    const ai = a.matchIds[i] ?? '';
    const bi = b.matchIds[i] ?? '';
    if (ai !== bi) return ai < bi ? -1 : 1;
  }
  return 0;
}

export function sortSelectable(items: SelectableMatch[]): SelectableMatch[] {
  return [...items].sort(compareSelectable);
}

export function toSelectable(m: MatchCandidate): SelectableMatch {
  return {
    ruleId: m.rule.id,
    priority: m.rule.priority,
    matchIds: Array.from(m.match.nodes.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, hostId]) => hostId),
  };
}
