import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRepository } from '../../src/data/contentRepository.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const contentDir = path.resolve(here, '../../src/content');

const read = (name) => JSON.parse(fs.readFileSync(path.join(contentDir, name), 'utf8'));

export function loadContent() {
  return {
    assemblies: read('assemblies.json'),
    parts: read('parts.json'),
    issues: read('issues.json'),
    guides: read('guides.json'),
    sources: read('sources.json'),
    modelMap: read('model-map.json'),
  };
}

export function loadRepository() {
  const { assemblies, parts, issues, guides, sources } = loadContent();
  return createRepository({ assemblies, parts, issues, guides, sources });
}
