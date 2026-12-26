#!/usr/bin/env node
/**
 * Build-time content gate. Fails with actionable errors before Vite builds.
 * Run: npm run validate:content
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(root, 'src', 'content');
const publicDir = path.join(root, 'public');

const errors = [];
const warnings = [];

const fail = (message) => errors.push(message);
const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;
const isKebab = (value) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

function readJson(name) {
  const file = path.join(contentDir, name);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${name}: could not read/parse JSON — ${error.message}`);
    return null;
  }
}

const assemblies = readJson('assemblies.json');
const parts = readJson('parts.json');
const issues = readJson('issues.json');
const guides = readJson('guides.json');
const sources = readJson('sources.json');
const modelMap = readJson('model-map.json');

if (![assemblies, parts, issues, guides, sources, modelMap].every(Array.isArray)) {
  // modelMap is an object, guard separately below
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

if (!Array.isArray(assemblies)) fail('assemblies.json must be an array');
if (!Array.isArray(parts)) fail('parts.json must be an array');
if (!Array.isArray(issues)) fail('issues.json must be an array');
if (!Array.isArray(guides)) fail('guides.json must be an array');
if (!Array.isArray(sources)) fail('sources.json must be an array');
if (!isObject(modelMap)) fail('model-map.json must be an object');

function checkUniqueIds(label, items) {
  if (!Array.isArray(items)) return new Map();
  const map = new Map();
  for (const item of items) {
    if (!isObject(item) || !isNonEmptyString(item.id)) {
      fail(`${label}: every entry needs a string id`);
      continue;
    }
    if (!isKebab(item.id)) fail(`${label} "${item.id}": id must be lowercase kebab-case`);
    if (map.has(item.id)) fail(`${label}: duplicate id "${item.id}"`);
    map.set(item.id, item);
  }
  return map;
}

const assemblyMap = checkUniqueIds('assemblies.json', assemblies);
const partMap = checkUniqueIds('parts.json', parts);
const issueMap = checkUniqueIds('issues.json', issues);
const guideMap = checkUniqueIds('guides.json', guides);
const sourceMap = checkUniqueIds('sources.json', sources);

const allowedStatuses = new Set(['reviewed']);
const forbiddenPlaceholders = /\b(lorem ipsum|todo|tbd|placeholder text|coming soon)\b/i;

function checkText(label, value, { min = 1 } = {}) {
  if (!isNonEmptyString(value)) {
    fail(`${label}: must be a non-empty string`);
    return;
  }
  if (value.trim().length < min) fail(`${label}: text is suspiciously short (min ${min} chars)`);
  if (forbiddenPlaceholders.test(value)) fail(`${label}: contains placeholder wording`);
}

const ASSET_BASE = path.join(publicDir, 'assets');
const DIAGRAM_BASE = path.join(ASSET_BASE, 'diagrams');
const checkedDiagrams = new Set();

function checkDiagram(where, figure) {
  if (!isObject(figure)) {
    fail(`${where}: figure must be an object with src, alt, caption`);
    return;
  }
  checkText(`${where}.alt`, figure.alt, { min: 18 });
  checkText(`${where}.caption`, figure.caption, { min: 10 });
  if (!isNonEmptyString(figure.src)) {
    fail(`${where}.src: missing path`);
    return;
  }
  if (!figure.src.startsWith('assets/diagrams/') || !figure.src.endsWith('.svg')) {
    fail(`${where}.src: diagrams must be local SVG files under assets/diagrams/`);
    return;
  }
  if (figure.src.includes('..') || figure.src.includes('\\')) {
    fail(`${where}.src: unsafe path`);
    return;
  }
  const file = path.join(publicDir, figure.src);
  if (!fs.existsSync(file)) {
    fail(`${where}.src: file does not exist — public/${figure.src}`);
    return;
  }
  const svg = fs.readFileSync(file, 'utf8');
  if (!/<svg[\s>]/i.test(svg) || !/<\/svg>/i.test(svg)) fail(`${where}.src: not a complete SVG`);
  if (!/<title[\s>][\s\S]*?<\/title>/i.test(svg)) fail(`${where}.src: SVG must include a <title>`);
  if (!/<desc[\s>][\s\S]*?<\/desc>/i.test(svg)) fail(`${where}.src: SVG must include a <desc>`);
  if (/<script[\s>]/i.test(svg)) fail(`${where}.src: scripts are not allowed in diagrams`);
  if (/(?:href|src)=["']https?:/i.test(svg)) fail(`${where}.src: remote resources are not allowed in diagrams`);
  if (svg.length < 1500) fail(`${where}.src: diagram looks too small to be a useful figure`);
  checkedDiagrams.add(figure.src);
}

// ---- Sources -------------------------------------------------------------
if (Array.isArray(sources)) {
  for (const source of sources) {
    const where = `sources.json "${source.id ?? '?'}"`;
    checkText(`${where}.title`, source.title, { min: 5 });
    checkText(`${where}.publisher`, source.publisher, { min: 2 });
    if (!isNonEmptyString(source.url) || !/^https:\/\//.test(source.url)) {
      fail(`${where}.url: must be an https URL`);
    }
    try {
      // eslint-disable-next-line no-new
      new URL(source.url);
    } catch {
      fail(`${where}.url: invalid URL "${source.url}"`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(source.accessed || '')) {
      fail(`${where}.accessed: must be YYYY-MM-DD`);
    }
    checkText(`${where}.note`, source.note, { min: 10 });
  }
}

const checkSourceIds = (where, ids) => {
  if (!Array.isArray(ids)) {
    fail(`${where}: sourceIds/sources must be an array`);
    return;
  }
  for (const id of ids) {
    if (!sourceMap.has(id)) fail(`${where}: unknown source id "${id}"`);
  }
};

// ---- Assemblies ----------------------------------------------------------
if (Array.isArray(assemblies)) {
  for (const assembly of assemblies) {
    checkText(`assemblies.json "${assembly.id}".label`, assembly.label);
    checkText(`assemblies.json "${assembly.id}".blurb`, assembly.blurb);
  }
}

// ---- Parts ---------------------------------------------------------------
if (Array.isArray(parts)) {
  for (const part of parts) {
    const where = `parts.json "${part.id ?? '?'}"`;
    checkText(`${where}.name`, part.name, { min: 2 });
    if (!assemblyMap.has(part.assembly)) fail(`${where}: unknown assembly "${part.assembly}"`);
    checkText(`${where}.summary`, part.summary, { min: 60 });
    if (!Array.isArray(part.searchTerms) || part.searchTerms.length < 2) {
      fail(`${where}: needs at least two searchTerms`);
    }
    if (!Array.isArray(part.specs) || part.specs.length < 2) {
      fail(`${where}: needs at least two specs`);
    } else {
      for (const [index, spec] of part.specs.entries()) {
        checkText(`${where}.specs[${index}].label`, spec.label);
        checkText(`${where}.specs[${index}].value`, spec.value, { min: 4 });
      }
    }
    checkSourceIds(`${where}.sourceIds`, part.sourceIds || []);
    if (!allowedStatuses.has(part.status)) fail(`${where}: status must be "reviewed" for production`);
  }
  for (const assembly of assemblyMap.values()) {
    const count = parts.filter((part) => part.assembly === assembly.id).length;
    if (count === 0) fail(`assemblies.json "${assembly.id}": no parts reference this assembly`);
  }
}

// ---- Guides --------------------------------------------------------------
if (Array.isArray(guides)) {
  for (const guide of guides) {
    const where = `guides.json "${guide.id ?? '?'}"`;
    checkText(`${where}.title`, guide.title, { min: 8 });
    checkText(`${where}.applicability`, guide.applicability, { min: 40 });
    checkText(`${where}.summary`, guide.summary, { min: 50 });
    checkText(`${where}.difficulty`, guide.difficulty);
    checkText(`${where}.time`, guide.time);
    if (!Array.isArray(guide.partIds) || guide.partIds.length === 0) {
      fail(`${where}: partIds must list at least one part`);
    } else {
      for (const id of guide.partIds) if (!partMap.has(id)) fail(`${where}: unknown partId "${id}"`);
    }
    for (const field of ['tools', 'consumables', 'prerequisites', 'warnings', 'steps', 'sources']) {
      if (!Array.isArray(guide[field]) || guide[field].length === 0) {
        fail(`${where}.${field}: must be a non-empty array`);
      }
    }
    for (const [index, tool] of (guide.tools || []).entries()) checkText(`${where}.tools[${index}]`, tool);
    for (const [index, item] of (guide.consumables || []).entries()) checkText(`${where}.consumables[${index}]`, item);
    for (const [index, item] of (guide.prerequisites || []).entries()) checkText(`${where}.prerequisites[${index}]`, item);
    for (const [index, warning] of (guide.warnings || []).entries()) {
      if (!['danger', 'caution', 'info'].includes(warning.severity)) {
        fail(`${where}.warnings[${index}]: severity must be danger|caution|info`);
      }
      checkText(`${where}.warnings[${index}].text`, warning.text, { min: 20 });
    }
    checkDiagram(`${where}.hero`, guide.hero);
    if (!Array.isArray(guide.steps) || guide.steps.length < 4) {
      fail(`${where}.steps: need at least four steps for a complete guide`);
    } else {
      for (const [index, step] of guide.steps.entries()) {
        checkText(`${where}.steps[${index}].title`, step.title, { min: 5 });
        checkText(`${where}.steps[${index}].body`, step.body, { min: 40 });
        if (step.figure) checkDiagram(`${where}.steps[${index}].figure`, step.figure);
        if (step.warning) {
          if (!['danger', 'caution', 'info'].includes(step.warning.severity)) {
            fail(`${where}.steps[${index}].warning: invalid severity`);
          }
          checkText(`${where}.steps[${index}].warning.text`, step.warning.text, { min: 20 });
        }
      }
    }
    checkSourceIds(`${where}.sources`, guide.sources || []);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(guide.lastReviewed || '')) {
      fail(`${where}.lastReviewed: must be YYYY-MM-DD`);
    }
    if (!allowedStatuses.has(guide.status)) fail(`${where}: status must be "reviewed" for production`);
  }
  if (guides.length < 3) warnings.push('Fewer than three complete guides present.');
}

// ---- Issues --------------------------------------------------------------
if (Array.isArray(issues)) {
  for (const issue of issues) {
    const where = `issues.json "${issue.id ?? '?'}"`;
    checkText(`${where}.title`, issue.title, { min: 6 });
    checkText(`${where}.summary`, issue.summary, { min: 50 });
    for (const field of ['symptoms', 'aliases', 'keywords', 'partIds', 'warnings', 'questions', 'causes', 'sources']) {
      if (!Array.isArray(issue[field]) || issue[field].length === 0) {
        fail(`${where}.${field}: must be a non-empty array`);
      }
    }
    for (const id of issue.partIds || []) {
      if (!partMap.has(id)) fail(`${where}: unknown partId "${id}"`);
    }
    for (const [index, warning] of (issue.warnings || []).entries()) {
      if (!['danger', 'caution', 'info'].includes(warning.severity)) {
        fail(`${where}.warnings[${index}]: invalid severity`);
      }
      checkText(`${where}.warnings[${index}].text`, warning.text, { min: 20 });
    }
    checkSourceIds(`${where}.sources`, issue.sources || []);

    const causeIds = new Set();
    if (!Array.isArray(issue.causes) || issue.causes.length === 0) {
      fail(`${where}.causes: at least one cause needed`);
    } else {
      for (const [index, cause] of issue.causes.entries()) {
        const cw = `${where}.causes[${index}] ("${cause.id ?? '?'}")`;
        if (!isKebab(cause.id)) fail(`${cw}: cause id must be kebab-case`);
        if (causeIds.has(cause.id)) fail(`${cw}: duplicate cause id`);
        causeIds.add(cause.id);
        checkText(`${cw}.title`, cause.title, { min: 5 });
        checkText(`${cw}.check`, cause.check, { min: 40 });
        if (!partMap.has(cause.partId)) fail(`${cw}: unknown partId "${cause.partId}"`);
        if (!(issue.partIds || []).includes(cause.partId)) {
          fail(`${cw}: partId "${cause.partId}" must also be listed in issue.partIds`);
        }
        if (!isFiniteNumber(cause.sortOrder) || cause.sortOrder < 0) fail(`${cw}.sortOrder: must be a number >= 0`);
        if (cause.guideId) {
          const guide = guideMap.get(cause.guideId);
          if (!guide) fail(`${cw}: unknown guideId "${cause.guideId}"`);
          else if (!guide.partIds.includes(cause.partId)) {
            fail(`${cw}: guide "${cause.guideId}" does not include cause partId "${cause.partId}"`);
          }
        }
      }
    }

    const questionIds = new Set();
    for (const [qIndex, question] of (issue.questions || []).entries()) {
      const qw = `${where}.questions[${qIndex}]`;
      if (!isKebab(question.id)) fail(`${qw}: question id must be kebab-case`);
      if (questionIds.has(question.id)) fail(`${qw}: duplicate question id "${question.id}"`);
      questionIds.add(question.id);
      checkText(`${qw}.prompt`, question.prompt, { min: 10 });
      if (!Array.isArray(question.options) || question.options.length < 2) {
        fail(`${qw}: needs at least two options`);
        continue;
      }
      const optionValues = new Set();
      const referenced = new Set();
      for (const [oIndex, option] of question.options.entries()) {
        checkText(`${qw}.options[${oIndex}].label`, option.label, { min: 3 });
        if (!isNonEmptyString(option.value)) fail(`${qw}.options[${oIndex}].value: missing`);
        if (optionValues.has(option.value)) fail(`${qw}: duplicate option value "${option.value}"`);
        optionValues.add(option.value);
        if (!Array.isArray(option.causeIds) || option.causeIds.length === 0) {
          fail(`${qw}.options[${oIndex}]: causeIds must be a non-empty array`);
        } else {
          for (const id of option.causeIds) {
            if (!causeIds.has(id)) fail(`${qw}.options[${oIndex}]: unknown cause id "${id}"`);
            referenced.add(id);
          }
        }
      }
      for (const id of causeIds) {
        if (!referenced.has(id)) {
          fail(`${qw}: cause "${id}" is not reachable from any option — answers could never include it`);
        }
      }
    }
  }
}

// ---- Model map -----------------------------------------------------------
if (isObject(modelMap)) {
  const nodes = modelMap.nodes;
  if (!Array.isArray(nodes)) {
    fail('model-map.json: nodes must be an array');
  } else {
    const seenNodeNames = new Set();
    const seenPartIds = new Set();
    for (const [index, node] of nodes.entries()) {
      const where = `model-map.json nodes[${index}]`;
      checkText(`${where}.nodeName`, node.nodeName);
      if (seenNodeNames.has(node.nodeName)) fail(`${where}: duplicate nodeName "${node.nodeName}"`);
      seenNodeNames.add(node.nodeName);
      if (!partMap.has(node.partId)) fail(`${where}: unknown partId "${node.partId}"`);
      if (seenPartIds.has(node.partId)) fail(`${where}: duplicate partId "${node.partId}"`);
      seenPartIds.add(node.partId);
      if (!Array.isArray(node.explodeDirection) || node.explodeDirection.length !== 3 || !node.explodeDirection.every(isFiniteNumber)) {
        fail(`${where}.explodeDirection: must be [x, y, z] finite numbers`);
      } else {
        const length = Math.hypot(...node.explodeDirection);
        const distance = node.explodeDistance;
        if (!isFiniteNumber(distance) || distance < 0 || distance > 0.6) {
          fail(`${where}.explodeDistance: must be between 0 and 0.6 metres`);
        }
        if (distance === 0 && length > 1e-6) fail(`${where}: zero distance should use [0,0,0] direction`);
        if (distance > 0 && (length < 0.98 || length > 1.02)) {
          fail(`${where}.explodeDirection: non-zero directions should be unit length (got ${length.toFixed(3)})`);
        }
      }
    }
    for (const partId of partMap.keys()) {
      if (!seenPartIds.has(partId)) fail(`model-map.json: no node entry for part "${partId}"`);
    }
  }
}

// ---- Orphan / quality checks --------------------------------------------
for (const partId of partMap.keys()) {
  const hasGuide = (guides || []).some((guide) => guide.partIds?.includes(partId));
  const hasIssue = (issues || []).some((issue) => issue.partIds?.includes(partId));
  if (!hasGuide && !hasIssue) warnings.push(`Part "${partId}" has neither a guide nor a symptom check yet.`);
}

if (checkedDiagrams.size < 6) {
  warnings.push(`Only ${checkedDiagrams.size} diagrams validated; expected at least six.`);
}

if (warnings.length) {
  console.log('Content validation warnings:');
  for (const warning of warnings) console.log(`  - ${warning}`);
}

if (errors.length) {
  console.error(`Content validation FAILED with ${errors.length} error(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const diagramList = [...new Set([...(guides || []).flatMap((guide) => [guide.hero, ...(guide.steps || []).flatMap((step) => (step.figure ? [step.figure] : []))])])].filter(Boolean);
console.log(
  `Content OK: ${parts.length} parts, ${guides.length} guides, ${issues.length} issues, ${sources.length} sources, ${new Set(diagramList.map((figure) => figure.src)).size} diagrams, ${modelMap.nodes.length} model nodes.`
);
