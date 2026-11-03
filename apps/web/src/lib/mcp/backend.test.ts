import { describe, expect, it } from 'vitest';
import { visibleFor } from './backend.server';
import type { ToolGroup } from '#lib/server/tools/index.ts';

const tool = (name: string, readOnly: boolean) => ({ name, title: name, description: '', input: { type: 'object' as const, properties: {} }, readOnly, destructive: false });
const groups: ToolGroup[] = [
  { id: 'training', name: 'Training', description: '', tools: [tool('overview', true), tool('log_session', false)] },
  { id: 'health', name: 'Health', description: '', tools: [tool('overview', true), tool('add_weight', false)] }
];
const names = (w: boolean) => visibleFor(w, groups).flatMap((g) => g.tools.map((t) => `${g.id}__${t.name}`));

describe('what a caller sees', () => {
  it('gives a read-only caller the reading tools only', () => {
    expect(names(false)).toEqual(['training__overview', 'health__overview']);
  });
  it('adds the writes with a write scope', () => {
    expect(names(true)).toEqual(['training__overview', 'training__log_session', 'health__overview', 'health__add_weight']);
  });
});
