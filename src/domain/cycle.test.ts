import { describe, expect, it } from 'vitest';
import { getNextCycleIndex, getNextTemplateId } from './cycle';
import { cycle, session } from './testUtils';

describe('cycle', () => {
  const c = cycle(['A', 'B', 'C']);

  it('starts with the first template when nothing is logged', () => {
    expect(getNextTemplateId(c, [])).toBe('A');
    expect(getNextTemplateId(cycle([]), [])).toBeUndefined();
  });

  it('advances after the most recent completed session and wraps around', () => {
    expect(getNextTemplateId(c, [session(1, [], { templateId: 'A' })])).toBe('B');
    expect(getNextTemplateId(c, [session(1, [], { templateId: 'A' }), session(2, [], { templateId: 'C' })])).toBe('A');
  });

  it('ignores active/deleted sessions and templates not in the cycle', () => {
    const sessions = [
      session(1, [], { templateId: 'A' }),
      session(2, [], { templateId: 'B', status: 'active' }),
      session(3, [], { templateId: 'C', deletedAt: 3 }),
      session(4, [], { templateId: 'X' }),
    ];
    expect(getNextTemplateId(c, sessions)).toBe('B');
  });

  it('uses stored cycleIndex when a template repeats (A B A C)', () => {
    const rep = cycle(['A', 'B', 'A', 'C']);
    const s = [session(1, [], { templateId: 'A', cycleId: 'cycle', cycleIndex: 2 })];
    expect(getNextCycleIndex(rep, s)).toBe(3);
    expect(getNextTemplateId(rep, s)).toBe('C');
    // Without index it falls back to first occurrence
    expect(getNextTemplateId(rep, [session(1, [], { templateId: 'A' })])).toBe('B');
  });
});
