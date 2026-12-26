import MiniSearch from 'minisearch';

/**
 * Reviewed query-expansion vocabulary. It supplements MiniSearch's prefix and
 * fuzzy matching so domain slang and common misspellings still land on the
 * right content. Keep this list small and verify additions with tests.
 */
export const SYNONYMS = {
  mech: ['derailleur'],
  mechs: ['derailleur'],
  deraileur: ['derailleur'],
  derailer: ['derailleur'],
  derailler: ['derailleur'],
  brifter: ['shifters', 'levers'],
  brifters: ['shifters', 'levers'],
  shifter: ['shifters', 'levers'],
  shifters: ['levers', 'shifting'],
  tyre: ['tire', 'wheel'],
  tyres: ['tires', 'wheels'],
  tires: ['tyres', 'wheels'],
  wheels: ['wheel'],
  squeel: ['squeal'],
  squeeling: ['squealing', 'squeal'],
  squeal: ['squealing', 'squeak'],
  squeeking: ['squeaking', 'squeak', 'squeal'],
  squeeky: ['squeaky', 'squeak', 'squeal'],
  squeaky: ['squeak', 'squeal'],
  squeek: ['squeak', 'squeal'],
  brake: ['brakes', 'braking'],
  brakes: ['brake', 'braking'],
  click: ['clicking', 'tick'],
  clicking: ['click', 'tick'],
  creak: ['creaking', 'creaks'],
  creaking: ['creak'],
  gear: ['gears', 'shifting'],
  gears: ['gear', 'shifting'],
  shifting: ['shift', 'gears'],
  bb: ['bottom', 'bracket'],
  crank: ['crankset', 'cranks'],
  cranks: ['crankset', 'crank'],
  pedal: ['pedals', 'pedalling'],
  pedals: ['pedal'],
  pedalling: ['pedaling', 'pedal'],
  rotor: ['disc'],
  pads: ['pad'],
  loose: ['play', 'knock'],
  knocking: ['knock', 'click'],
  wobble: ['wobbling', 'loose'],
  stretched: ['elongation', 'worn'],
  stretch: ['elongation', 'wear'],
  lube: ['lubricant', 'lubrication'],
};

export function tokenize(text) {
  return String(text ?? '')
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
}

function buildDocuments(repo) {
  const partNames = (partIds = []) =>
    partIds.map((id) => repo.getPart(id)?.name ?? '').filter(Boolean).join(' ');

  const issueDocs = repo.issues.map((issue) => ({
    id: `issue:${issue.id}`,
    kind: 'issue',
    refId: issue.id,
    title: issue.title,
    summary: issue.summary,
    symptomText: [...(issue.symptoms || []), ...(issue.aliases || [])].join(' '),
    bodyText: [
      ...(issue.keywords || []),
      ...(issue.causes || []).map((cause) => `${cause.title} ${cause.check}`),
      ...(issue.questions || []).flatMap((question) => [
        question.prompt,
        ...question.options.map((option) => option.label),
      ]),
      ...(issue.warnings || []).map((warning) => warning.text),
    ].join(' '),
    searchTerms: [...partNames(issue.partIds), ...(issue.keywords || [])].join(' '),
    partIds: issue.partIds,
    assembly: '',
  }));

  const guideDocs = repo.guides.map((guide) => ({
    id: `guide:${guide.id}`,
    kind: 'guide',
    refId: guide.id,
    title: guide.title,
    summary: guide.summary,
    symptomText: guide.applicability,
    bodyText: [
      ...(guide.tools || []),
      ...(guide.consumables || []),
      ...(guide.prerequisites || []),
      ...(guide.warnings || []).map((warning) => warning.text),
      ...(guide.steps || []).flatMap((step) => [
        step.title,
        step.body,
        step.warning?.text ?? '',
        step.figure?.caption ?? '',
      ]),
    ].join(' '),
    searchTerms: [partNames(guide.partIds), guide.difficulty, guide.time].join(' '),
    partIds: guide.partIds,
    assembly: '',
  }));

  const partDocs = repo.parts.map((part) => ({
    id: `part:${part.id}`,
    kind: 'part',
    refId: part.id,
    title: part.name,
    summary: part.summary,
    symptomText: (part.searchTerms || []).join(' '),
    bodyText: [
      ...(part.specs || []).flatMap((spec) => [spec.label, spec.value]),
      repo.getAssembly(part.assembly)?.label ?? '',
    ].join(' '),
    searchTerms: [
      ...(part.searchTerms || []),
      ...repo.guidesForPart(part.id).map((guide) => guide.title),
      ...repo.issuesForPart(part.id).map((issue) => issue.title),
    ].join(' '),
    partIds: [part.id],
    assembly: part.assembly,
  }));

  return [...issueDocs, ...guideDocs, ...partDocs];
}

export function createBikeSearch(repo) {
  const documents = buildDocuments(repo);
  const miniSearch = new MiniSearch({
    idField: 'id',
    fields: ['title', 'symptomText', 'summary', 'searchTerms', 'bodyText'],
    storeFields: ['kind', 'refId', 'title', 'summary', 'partIds', 'assembly'],
    tokenize,
    processTerm: (term) => term.toLowerCase(),
    searchOptions: {
      prefix: true,
      fuzzy: 0.3,
      maxFuzzy: 2,
      combineWith: 'AND',
      boost: { title: 5, symptomText: 3.2, searchTerms: 2.4, summary: 1.4, bodyText: 1 },
    },
  });
  miniSearch.addAll(documents);

  const normalizeResults = (results, weight = 1) =>
    results.map((result) => ({
      docId: result.id,
      kind: result.kind,
      refId: result.refId,
      title: result.title,
      summary: result.summary,
      partIds: Array.isArray(result.partIds) ? result.partIds : [],
      assembly: result.assembly || '',
      score: result.score * weight,
    }));

  const search = (query, { kind = 'all', limit = 24 } = {}) => {
    const rawTokens = tokenize(query);
    if (!rawTokens.length) return [];

    const baseQuery = rawTokens.join(' ');
    const rawBaseResults = normalizeResults(
      miniSearch.search(baseQuery, { combineWith: 'AND', prefix: true, fuzzy: 0.3, maxFuzzy: 2 }),
      1
    );
    // Fuzzy AND can still accept weak coincidental matches (e.g. "squeezing"
    // for "squeeling"). Keep only base hits near the strongest strict hit.
    const topBaseScore = rawBaseResults.reduce((max, result) => Math.max(max, result.score), 0);
    const baseResults = rawBaseResults.filter((result) => result.score >= topBaseScore * 0.25);

    const merged = new Map();
    for (const result of baseResults) merged.set(result.docId, result);

    // If the strict query finds little or nothing, broaden with reviewed
    // synonyms and OR semantics, ranking those hits a little lower.
    if (merged.size < 4) {
      const expandedTokens = [...new Set(rawTokens.flatMap((token) => [token, ...(SYNONYMS[token] || [])]))];
      if (expandedTokens.length > rawTokens.length || merged.size === 0) {
        const expandedResults = normalizeResults(
          miniSearch.search(expandedTokens.join(' '), {
            combineWith: 'OR',
            prefix: true,
            fuzzy: 0.3,
            maxFuzzy: 2,
          }),
          0.82
        );
        // OR queries return anything that shares a single common word. Keep
        // only expanded hits that score close to the strongest broadened hit,
        // so "squeeling brakes" does not surface unrelated brake-adjacent parts.
        const topExpandedScore = expandedResults.reduce(
          (max, result) => Math.max(max, result.score),
          0
        );
        for (const result of expandedResults) {
          const existing = merged.get(result.docId);
          if (existing) {
            if (existing.score < result.score) {
              merged.set(result.docId, { ...result, score: Math.max(existing.score, result.score) + 0.01 });
            }
            continue;
          }
          if (result.score >= topExpandedScore * 0.23) {
            merged.set(result.docId, result);
          }
        }
      }
    }

    // Context expansion: when a symptom check is among the strongest hits, add
    // the components that check is about, so a user who searched a phrase like
    // "clicking while pedaling" can jump straight to the bottom bracket too.
    const preliminary = [...merged.values()].sort((a, b) => b.score - a.score);
    const topIssueIndex = preliminary.findIndex((result) => result.kind === 'issue');
    if (topIssueIndex >= 0 && topIssueIndex <= 2) {
      const issueResult = preliminary[topIssueIndex];
      const issue = repo.getIssue(issueResult.refId);
      for (const partId of issue?.partIds || []) {
        const docId = `part:${partId}`;
        if (merged.has(docId)) continue;
        const part = repo.getPart(partId);
        if (!part) continue;
        merged.set(docId, {
          docId,
          kind: 'part',
          refId: part.id,
          title: part.name,
          summary: part.summary,
          partIds: [part.id],
          assembly: part.assembly,
          score: issueResult.score * 0.08,
        });
      }
    }

    return [...merged.values()]
      .filter((result) => kind === 'all' || result.kind === kind)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.title.localeCompare(b.title);
      })
      .slice(0, limit);
  };

  return { search, documents, miniSearch };
}
