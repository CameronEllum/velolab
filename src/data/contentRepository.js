/**
 * Read-only access layer over the local, validated content bundle.
 * The UI and the search/diagnosis logic only talk to this repository.
 */
export function createRepository({ parts, assemblies, issues, guides, sources }) {
  const partsById = new Map(parts.map((part) => [part.id, part]));
  const issuesById = new Map(issues.map((issue) => [issue.id, issue]));
  const guidesById = new Map(guides.map((guide) => [guide.id, guide]));
  const sourcesById = new Map(sources.map((source) => [source.id, source]));
  const assembliesById = new Map(assemblies.map((assembly) => [assembly.id, assembly]));
  const partOrder = new Map(parts.map((part, index) => [part.id, index]));

  const guidesForPart = (partId) => guides.filter((guide) => guide.partIds.includes(partId));
  const issuesForPart = (partId) => issues.filter((issue) => issue.partIds.includes(partId));

  const groupedParts = assemblies.map((assembly) => ({
    ...assembly,
    parts: parts
      .filter((part) => part.assembly === assembly.id)
      .sort((a, b) => partOrder.get(a.id) - partOrder.get(b.id)),
  }));

  const guideNeighbors = (guideId) => {
    const index = guides.findIndex((guide) => guide.id === guideId);
    if (index < 0) return { previous: null, next: null };
    return {
      previous: index > 0 ? guides[index - 1] : null,
      next: index < guides.length - 1 ? guides[index + 1] : null,
    };
  };

  const resolveSources = (sourceIds = []) =>
    sourceIds.map((id) => sourcesById.get(id)).filter(Boolean);

  return {
    parts,
    assemblies,
    issues,
    guides,
    sources,
    partsById,
    issuesById,
    guidesById,
    sourcesById,
    assembliesById,
    groupedParts,
    guidesForPart,
    issuesForPart,
    guideNeighbors,
    resolveSources,
    getPart: (id) => partsById.get(id) || null,
    getIssue: (id) => issuesById.get(id) || null,
    getGuide: (id) => guidesById.get(id) || null,
    getSource: (id) => sourcesById.get(id) || null,
    getAssembly: (id) => assembliesById.get(id) || null,
  };
}
