import { describe, expect, it } from 'vitest';
import { createBikeSearch, SYNONYMS, tokenize } from '../../src/search/search.js';
import { loadRepository } from './helpers.js';

const repo = loadRepository();
const search = createBikeSearch(repo);

const refs = (results) => results.map((result) => `${result.kind}:${result.refId}`);

describe('fuzzy symptom search', () => {
  it('finds the brake squeal check for a misspelled query', () => {
    const results = search.search('squeeling brakes');
    expect(results[0]).toMatchObject({ kind: 'issue', refId: 'brake-squeal' });
    expect(refs(results.slice(0, 6))).toEqual(
      expect.arrayContaining([
        'issue:brake-squeal',
        'guide:disc-brake-pads',
        'part:front-brake',
        'part:rear-brake',
      ])
    );
    // OR-expansion should not flood results with unrelated symptoms.
    expect(refs(results)).not.toContain('issue:pedal-click');
    expect(refs(results)).not.toContain('issue:wheel-rub');
    expect(refs(results)).not.toContain('part:bottom-bracket');
  });

  it('understands workshop slang ("rear mech")', () => {
    const results = search.search('rear mech');
    const top = refs(results.slice(0, 4));
    expect(top).toContain('part:rear-derailleur');
    expect(top).toContain('issue:gear-skipping');
  });

  it('maps natural symptom phrasing to the guided check first', () => {
    expect(search.search('clicking while pedaling')[0]).toMatchObject({
      kind: 'issue',
      refId: 'pedal-click',
    });
    expect(search.search('wheel rubbing')[0]).toMatchObject({
      kind: 'issue',
      refId: 'wheel-rub',
    });
    expect(search.search('gears jumping')[0]).toMatchObject({
      kind: 'issue',
      refId: 'gear-skipping',
    });
    expect(search.search('brakes squeeking')[0]).toMatchObject({
      kind: 'issue',
      refId: 'brake-squeal',
    });
  });

  it('finds both the chain wear check and illustrated guide', () => {
    const refsFound = refs(search.search('worn chain').slice(0, 5));
    expect(refsFound).toContain('issue:chain-wear');
    expect(refsFound).toContain('guide:chain-wear');
    expect(refsFound).toContain('part:chain');
  });

  it('finds guide names and parts directly', () => {
    expect(refs(search.search('thru axle wheel').slice(0, 5))).toContain('guide:wheel-thru-axle');
    expect(refs(search.search('brake pads').slice(0, 5))).toContain('guide:disc-brake-pads');
    expect(refs(search.search('front derailleur').slice(0, 4))).toContain('part:front-derailleur');
  });

  it('supports narrowing to a result kind', () => {
    const guidesOnly = search.search('brake', { kind: 'guide' });
    expect(guidesOnly.length).toBeGreaterThan(0);
    expect(guidesOnly.every((result) => result.kind === 'guide')).toBe(true);

    const issuesOnly = search.search('chain', { kind: 'issue' });
    expect(issuesOnly.length).toBeGreaterThan(0);
    expect(issuesOnly.every((result) => result.kind === 'issue')).toBe(true);
  });

  it('returns no results for empty, whitespace or punctuation-only queries', () => {
    expect(search.search('')).toEqual([]);
    expect(search.search('   ')).toEqual([]);
    expect(search.search('!!!')).toEqual([]);
  });

  it('keeps synonym expansion vocabulary clean', () => {
    for (const [key, values] of Object.entries(SYNONYMS)) {
      expect(key).toMatch(/^[a-z]+$/);
      expect(Array.isArray(values)).toBe(true);
      expect(values.length).toBeGreaterThan(0);
    }
    expect(tokenize('Rear-Mech & 105 Di2')).toEqual(['rear', 'mech', '105', 'di2']);
  });
});
