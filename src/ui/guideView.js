import { assetUrl } from '../utils/assetUrl.js';
import { escapeHtml, formatDate, icon, pluralize, warningCard } from './helpers.js';

export function renderGuideFigure(figure, { hero = false } = {}) {
  if (!figure) return '';
  const src = assetUrl(figure.src);
  const alt = escapeHtml(figure.alt || '');
  const caption = escapeHtml(figure.caption || '');
  const title = escapeHtml(figure.caption || 'Repair diagram');
  return `
    <figure class="guide-figure${hero ? ' is-hero' : ''}">
      <button
        class="guide-figure-btn"
        type="button"
        data-figure-src="${src}"
        data-figure-title="${title}"
        data-figure-caption="${caption}"
        data-figure-alt="${alt}"
        aria-label="Enlarge diagram: ${title}"
      >
        <img src="${src}" alt="${alt}" loading="${hero ? 'eager' : 'lazy'}" decoding="async" />
        <span class="figure-zoom">${icon('zoom')}<span>Enlarge</span></span>
      </button>
      ${figure.caption ? `<figcaption>${escapeHtml(figure.caption)}</figcaption>` : ''}
    </figure>`;
}

export function renderSources(sourceIds, repo) {
  const sources = repo.resolveSources(sourceIds);
  if (!sources.length) return '';
  return `
    <section class="guide-sources" aria-label="Sources used for this guide">
      <div class="section-heading">
        <span class="section-kicker">${icon('link')} Research trail</span>
        <h3>Sources &amp; further reading</h3>
      </div>
      <ol class="source-list">
        ${sources
          .map(
            (source) => `
          <li class="source-item">
            <div class="source-main">
              <a class="source-link" href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">
                <span>${escapeHtml(source.title)}</span>
                ${icon('arrow-up-right', 'icon icon-sm')}
              </a>
              <span class="source-meta">${escapeHtml(source.publisher)} · Accessed ${escapeHtml(formatDate(source.accessed))}</span>
              ${source.note ? `<p class="source-note">${escapeHtml(source.note)}</p>` : ''}
            </div>
          </li>`
          )
          .join('')}
      </ol>
      <p class="source-footnote">External links open the publisher's own documentation. VeloLab is independent and not affiliated with Shimano or Park Tool.</p>
    </section>`;
}

export function renderGuideCard(guide, repo, { compact = false } = {}) {
  return `
    <button class="guide-card${compact ? ' is-compact' : ''}" type="button" data-open-guide="${escapeHtml(guide.id)}">
      <span class="guide-card-top">
        <span class="chip chip-quiet">${escapeHtml(guide.difficulty)}</span>
        <span class="guide-card-time">${escapeHtml(guide.time)}</span>
      </span>
      <span class="guide-card-title">${escapeHtml(guide.title)}</span>
      <span class="guide-card-copy">${escapeHtml(guide.summary)}</span>
      <span class="guide-card-parts">${guide.partIds
        .map((id) => repo.getPart(id)?.name || id)
        .map((name) => `<span class="part-tag">${escapeHtml(name)}</span>`)
        .join('')}</span>
      <span class="guide-card-cta">Read guide ${icon('arrow-right', 'icon icon-sm')}</span>
    </button>`;
}

export function renderGuideArticle(guide, repo, { mode = 'library' } = {}) {
  const neighbors = repo.guideNeighbors(guide.id);
  const parts = guide.partIds.map((id) => repo.getPart(id)).filter(Boolean);
  const safetyWarnings = (guide.warnings || []).filter((warning) => warning.severity !== 'info');
  const infoWarnings = (guide.warnings || []).filter((warning) => warning.severity === 'info');
  const totalSteps = (guide.steps || []).length;

  return `
    <article class="guide-article" data-guide-id="${escapeHtml(guide.id)}">
      <header class="guide-header">
        ${mode === 'inspector' ? `<button class="back-link" type="button" data-guide-back>${icon('arrow-left')}<span>Back</span></button>` : ''}
        <div class="guide-kicker-row">
          <span class="eyebrow">Illustrated repair guide</span>
          <span class="status-chip status-reviewed">${icon('check', 'icon icon-xs')} Researched &amp; reviewed</span>
        </div>
        <h2 class="guide-title">${escapeHtml(guide.title)}</h2>
        <p class="guide-lead">${escapeHtml(guide.summary)}</p>
        <div class="guide-meta-row">
          <span class="meta-tile"><span class="meta-label">Difficulty</span><span class="meta-value">${escapeHtml(guide.difficulty)}</span></span>
          <span class="meta-tile"><span class="meta-label">Estimated time</span><span class="meta-value">${escapeHtml(guide.time)}</span></span>
          <span class="meta-tile"><span class="meta-label">Steps</span><span class="meta-value">${String(totalSteps).padStart(2, '0')}</span></span>
          <span class="meta-tile"><span class="meta-label">Reviewed</span><span class="meta-value">${escapeHtml(formatDate(guide.lastReviewed))}</span></span>
        </div>
      </header>

      <section class="applicability-box" aria-label="Applicability">
        <span class="applicability-icon">${icon('target')}</span>
        <div>
          <span class="eyebrow">Applies to</span>
          <p>${escapeHtml(guide.applicability)}</p>
          <div class="tag-row">
            ${parts
              .map(
                (part) =>
                  `<button class="part-tag part-tag-btn" type="button" data-select-part="${escapeHtml(part.id)}" data-focus-part="true">${icon('cube', 'icon icon-xs')}${escapeHtml(part.name)}</button>`
              )
              .join('')}
          </div>
        </div>
      </section>

      ${renderGuideFigure(guide.hero, { hero: true })}

      ${
        safetyWarnings.length
          ? `<section class="guide-safety" aria-label="Safety warnings">
              <span class="section-kicker">${icon('warning')} Read before starting</span>
              ${safetyWarnings.map(warningCard).join('')}
            </section>`
          : ''
      }

      <section class="guide-prep" aria-label="Tools, consumables and prerequisites">
        <div class="prep-card">
          <span class="section-kicker">${icon('wrench')} Tools</span>
          <ul class="check-list">
            ${(guide.tools || []).map((tool) => `<li>${icon('check', 'icon icon-xs')}<span>${escapeHtml(tool)}</span></li>`).join('')}
          </ul>
        </div>
        <div class="prep-card">
          <span class="section-kicker">${icon('layers')} Parts &amp; consumables</span>
          <ul class="check-list">
            ${(guide.consumables || []).map((item) => `<li>${icon('check', 'icon icon-xs')}<span>${escapeHtml(item)}</span></li>`).join('')}
          </ul>
          <span class="section-kicker prep-subkicker">Before you start</span>
          <ul class="plain-list">
            ${(guide.prerequisites || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
        </div>
      </section>

      ${infoWarnings.length ? `<div class="guide-notes">${infoWarnings.map(warningCard).join('')}</div>` : ''}

      <section class="guide-steps-section" aria-label="Step-by-step instructions">
        <div class="section-heading">
          <span class="section-kicker">Step by step</span>
          <h3>${totalSteps} steps to done</h3>
        </div>
        <ol class="guide-steps">
          ${(guide.steps || [])
            .map(
              (step, index) => `
            <li class="guide-step">
              <div class="step-rail"><span class="step-num">${String(index + 1).padStart(2, '0')}</span></div>
              <div class="step-content">
                <h4>${escapeHtml(step.title)}</h4>
                <p>${escapeHtml(step.body)}</p>
                ${step.figure ? renderGuideFigure(step.figure) : ''}
                ${step.warning ? warningCard(step.warning) : ''}
              </div>
            </li>`
            )
            .join('')}
        </ol>
      </section>

      <div class="guide-review-note">
        <span class="status-dot"></span>
        <p><strong>Last reviewed ${escapeHtml(formatDate(guide.lastReviewed))}.</strong> Component standards and manufacturer instructions change. Confirm your exact model marking and the latest manufacturer documentation before starting work.</p>
      </div>

      ${renderSources(guide.sources, repo)}

      ${
        mode === 'library'
          ? `<nav class="guide-pager" aria-label="More repair guides">
              ${
                neighbors.previous
                  ? `<button class="pager-link pager-prev" type="button" data-open-guide="${escapeHtml(neighbors.previous.id)}">
                      <span class="pager-dir">${icon('arrow-left', 'icon icon-sm')} Previous guide</span>
                      <span class="pager-title">${escapeHtml(neighbors.previous.title)}</span>
                    </button>`
                  : '<span></span>'
              }
              ${
                neighbors.next
                  ? `<button class="pager-link pager-next" type="button" data-open-guide="${escapeHtml(neighbors.next.id)}">
                      <span class="pager-dir">Next guide ${icon('arrow-right', 'icon icon-sm')}</span>
                      <span class="pager-title">${escapeHtml(neighbors.next.title)}</span>
                    </button>`
                  : '<span></span>'
              }
            </nav>`
          : ''
      }
    </article>`;
}
