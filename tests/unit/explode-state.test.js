import { describe, expect, it } from 'vitest';
import { clampExplodeAmount, explodedPosition } from '../../src/scene/explodeMath.js';
import { createStore } from '../../src/state/store.js';
import { assetUrl } from '../../src/utils/assetUrl.js';
import { loadContent, loadRepository } from './helpers.js';

describe('exploded-view math', () => {
  const original = { x: 0.25, y: -0.4, z: 0.1 };
  const direction = { x: 0.6, y: 0.8, z: 0 };
  const distance = 0.2;

  it('restores the exact original position when assembled (amount 0)', () => {
    expect(explodedPosition(original, direction, distance, 0)).toEqual(original);
  });

  it('moves by direction × distance when fully exploded (amount 1)', () => {
    const p = explodedPosition(original, direction, distance, 1);
    expect(p.x).toBeCloseTo(0.37, 10);
    expect(p.y).toBeCloseTo(-0.24, 10);
    expect(p.z).toBeCloseTo(0.1, 10);
  });

  it('interpolates at partial amounts', () => {
    const p = explodedPosition(original, direction, distance, 0.5);
    expect(p.x).toBeCloseTo(0.31, 10);
    expect(p.y).toBeCloseTo(-0.32, 10);
  });

  it('does not accumulate drift after repeated slider changes', () => {
    for (const amount of [0.2, 0.75, 1, 0.4, 0.9999, 0.13, 0.9, 0]) {
      explodedPosition(original, direction, distance, amount);
    }
    const p = explodedPosition(original, direction, distance, 0);
    expect(p).toEqual(original);
    const full = explodedPosition(original, direction, distance, 1);
    const fullAgain = explodedPosition(original, direction, distance, 1);
    expect(fullAgain).toEqual(full);
  });

  it('clamps and sanitises amounts', () => {
    expect(clampExplodeAmount(-1)).toBe(0);
    expect(clampExplodeAmount(4)).toBe(1);
    expect(clampExplodeAmount('nonsense')).toBe(0);
    expect(clampExplodeAmount(undefined)).toBe(0);
    expect(explodedPosition(original, direction, distance, 3)).toEqual({ x: 0.37, y: -0.24, z: 0.1 });
    expect(explodedPosition(original, direction, distance, -3)).toEqual(original);
  });

  it('keeps a stationary part (frame) exactly in place', () => {
    expect(explodedPosition(original, { x: 0, y: 0, z: 0 }, 0, 1)).toEqual(original);
  });
});

describe('tiny observable store', () => {
  it('merges updates, notifies subscribers and unsubscribes cleanly', () => {
    const store = createStore({ a: 1, b: 2 });
    const seen = [];
    const unsubscribe = store.subscribe((next, prev) => seen.push({ next, prev }));
    store.set({ b: 5 });
    expect(store.get()).toEqual({ a: 1, b: 5 });
    expect(seen).toHaveLength(1);
    expect(seen[0].prev.b).toBe(2);
    expect(seen[0].next.b).toBe(5);
    unsubscribe();
    store.set({ a: 9 });
    expect(seen).toHaveLength(1);
    expect(store.get().a).toBe(9);
  });

  it('supports functional updates', () => {
    const store = createStore({ count: 1 });
    store.set((state) => ({ count: state.count + 1 }));
    expect(store.get().count).toBe(2);
  });
});

describe('asset URLs under GitHub Pages subpaths', () => {
  it('prefixes relative paths with the configured base', () => {
    expect(assetUrl('assets/diagrams/chain-wear.svg', './')).toBe('./assets/diagrams/chain-wear.svg');
    expect(assetUrl('/assets/diagrams/chain-wear.svg', '/bike-repair-app/')).toBe(
      '/bike-repair-app/assets/diagrams/chain-wear.svg'
    );
    expect(assetUrl('assets/x.svg', '/bike-repair-app')).toBe('/bike-repair-app/assets/x.svg');
    expect(assetUrl('assets/x.svg', '')).toBe('./assets/x.svg');
  });
});

describe('content repository relationships', () => {
  const repo = loadRepository();
  const { parts, guides, modelMap, issues } = loadContent();

  it('groups every part under a known assembly', () => {
    expect(repo.groupedParts.reduce((sum, group) => sum + group.parts.length, 0)).toBe(parts.length);
    expect(repo.groupedParts.every((group) => group.parts.length > 0)).toBe(true);
  });

  it('links parts to their guides and issues from the same IDs', () => {
    expect(repo.guidesForPart('front-wheel').map((guide) => guide.id)).toEqual(['wheel-thru-axle']);
    expect(repo.guidesForPart('front-brake').map((guide) => guide.id)).toEqual(['disc-brake-pads']);
    expect(repo.guidesForPart('chain').map((guide) => guide.id)).toEqual(['chain-wear']);
    expect(repo.issuesForPart('front-brake').map((issue) => issue.id)).toContain('brake-squeal');
  });

  it('provides previous/next guide neighbours', () => {
    expect(repo.guideNeighbors(guides[0].id).previous).toBeNull();
    expect(repo.guideNeighbors(guides[0].id).next.id).toBe(guides[1].id);
    expect(repo.guideNeighbors(guides[2].id).next).toBeNull();
  });

  it('resolves sources and drops unknown ids', () => {
    const resolved = repo.resolveSources(['park-wheel', 'does-not-exist']);
    expect(resolved).toHaveLength(1);
    expect(resolved[0].publisher).toBe('Park Tool');
  });

  it('maps every model node to a real part and keeps every guide applicable', () => {
    expect(new Set(modelMap.nodes.map((node) => node.partId))).toEqual(new Set(parts.map((part) => part.id)));
    for (const guide of guides) {
      expect(guide.steps.length).toBeGreaterThanOrEqual(4);
      for (const partId of guide.partIds) expect(repo.getPart(partId)).not.toBeNull();
      expect(guide.sources.length).toBeGreaterThan(0);
    }
    for (const issue of issues) {
      for (const cause of issue.causes) {
        expect(issue.partIds).toContain(cause.partId);
      }
    }
  });
});
