import { describe, expect, it } from 'vitest';
import { getNextCycleIndex, getNextTemplateId, moveItem, movedIndex, removeFromCycle, reorderCycle, setNextInCycle } from './cycle';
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

describe('set next / reorder', () => {
  const c = cycle(['A', 'B', 'C']);
  const doneA = session(1000, [], { templateId: 'A', endedAt: 2000 });

  it('"set next" overrides until a workout is finished after it', () => {
    const set = setNextInCycle(c, 2, 5000); // choose C
    expect(getNextTemplateId(set, [doneA])).toBe('C');
    // finishing a workout afterwards resumes the normal rotation
    const doneC = session(6000, [], { templateId: 'C', cycleId: 'cycle', cycleIndex: 2, endedAt: 7000 });
    expect(getNextTemplateId(set, [doneA, doneC])).toBe('A');
    // finishing a different one (B) also consumes it
    const doneB = session(6000, [], { templateId: 'B', endedAt: 7000 });
    expect(getNextTemplateId(set, [doneA, doneB])).toBe('C');
  });

  it('reordering keeps the chosen next workout and follows the new order', () => {
    const set = setNextInCycle(c, 1, 5000); // B is next
    const moved = reorderCycle(set, 1, 2); // A C B
    expect(moved.templateIds).toEqual(['A', 'C', 'B']);
    expect(getNextTemplateId(moved, [doneA])).toBe('B');
    // without an override, "after A" follows the new order
    expect(getNextTemplateId(reorderCycle(c, 1, 2), [doneA])).toBe('C');
  });

  it('removing adjusts or clears the chosen next workout', () => {
    expect(removeFromCycle(setNextInCycle(c, 2), 0).nextIndex).toBe(1);
    expect(removeFromCycle(setNextInCycle(c, 2), 2).nextIndex).toBeUndefined();
    expect(removeFromCycle(setNextInCycle(c, 0), 2).nextIndex).toBe(0);
  });

  it('moveItem / movedIndex use drag-and-drop semantics', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(movedIndex(0, 0, 2)).toBe(2);
    expect(movedIndex(1, 0, 2)).toBe(0);
    expect(movedIndex(3, 0, 2)).toBe(3);
  });
});
