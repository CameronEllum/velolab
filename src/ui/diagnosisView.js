import { getDiagnosisState } from '../search/diagnosis.js';
import { escapeHtml, icon, pluralize, warningCard } from './helpers.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function renderAnswerTrail(answered) {
  if (!answered.length) return '';
  return `
    <div class="answer-trail" aria-label="Your answers so far">
      ${answered
        .map(
          ({ question, option }, index) => `
        <button class="answer-chip" type="button" data-change-answer="${escapeHtml(question.id)}" title="Change this answer">
          <span class="answer-chip-num">${index + 1}</span>
          <span class="answer-chip-label">${escapeHtml(option.label)}</span>
          <span class="answer-chip-change">Change</span>
        </button>`
        )
        .join('')}
    </div>`;
}

function renderCause(cause, index, repo) {
  const part = repo.getPart(cause.partId);
  const guide = cause.guideId ? repo.getGuide(cause.guideId) : null;
  return `
    <li class="cause-card">
      <div class="cause-index">${String(index + 1).padStart(2, '0')}</div>
      <div class="cause-main">
        <h4>${escapeHtml(cause.title)}</h4>
        <p>${escapeHtml(cause.check)}</p>
        <div class="cause-actions">
          <button class="btn btn-sm btn-ghost" type="button" data-select-part="${escapeHtml(cause.partId)}" data-focus-part="true">
            ${icon('target', 'icon icon-sm')}<span>View ${escapeHtml(part?.name || 'part')}</span>
          </button>
          ${
            guide
              ? `<button class="btn btn-sm btn-primary" type="button" data-open-guide="${escapeHtml(guide.id)}" data-guide-part="${escapeHtml(cause.partId)}">
                  <span>Open guide</span>${icon('arrow-right', 'icon icon-sm')}
                </button>`
              : ''
          }
        </div>
      </div>
    </li>`;
}

export function renderDiagnosis(issue, answers, repo) {
  const diagnosis = getDiagnosisState(issue, answers);
  const { answered, nextQuestion, remainingCauses, complete, totalQuestions } = diagnosis;
  const parts = issue.partIds.map((id) => repo.getPart(id)).filter(Boolean);
  const progress = totalQuestions ? Math.round((answered.length / totalQuestions) * 100) : 100;

  let body = '';
  if (complete) {
    const causesMarkup = remainingCauses.length
      ? `<ol class="cause-list">${remainingCauses
          .map((cause, index) => renderCause(cause, index, repo))
          .join('')}</ol>`
      : `<div class="empty-state is-inline">
          <span class="empty-icon">${icon('search')}</span>
          <h3>No common pattern matches those answers</h3>
          <p>Your combination does not point to one of the authored checks. Change an answer above, or have a qualified mechanic inspect the bike in person.</p>
          <button class="btn btn-ghost btn-sm" type="button" data-reset-diagnosis>${icon('reset', 'icon icon-sm')}<span>Start the check over</span></button>
        </div>`;

    body = `
      <section class="diagnosis-result" aria-live="polite">
        <div class="section-heading">
          <span class="section-kicker">${icon('wrench')} Guided next steps</span>
          <h3>${remainingCauses.length ? 'Checks to try next' : 'Nothing matched'}</h3>
          <p class="section-copy">${
            remainingCauses.length
              ? `${pluralize(remainingCauses.length, 'possible cause')} fit your answers. These are checks to narrow things down, not a certain diagnosis.`
              : 'No authored cause fits every answer you chose.'
          }</p>
        </div>
        ${causesMarkup}
      </section>`;
  } else if (nextQuestion) {
    const questionNumber = answered.length + 1;
    body = `
      <section class="question-card" aria-live="polite">
        <div class="question-top">
          <span class="kicker">Question ${questionNumber} of ${totalQuestions}</span>
          <span class="mono-note">${progress}%</span>
        </div>
        <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="Diagnosis progress">
          <span style="width:${progress}%"></span>
        </div>
        <h3 class="question-title">${escapeHtml(nextQuestion.prompt)}</h3>
        <div class="answer-list" role="group" aria-label="${escapeHtml(nextQuestion.prompt)}">
          ${nextQuestion.options
            .map(
              (option, index) => `
            <button class="answer-option" type="button" data-answer-question="${escapeHtml(nextQuestion.id)}" data-answer-value="${escapeHtml(option.value)}">
              <span class="option-letter">${LETTERS[index] || index + 1}</span>
              <span class="option-label">${escapeHtml(option.label)}</span>
              <span class="option-arrow">${icon('arrow-right', 'icon icon-sm')}</span>
            </button>`
            )
            .join('')}
        </div>
      </section>`;
  }

  return `
    <div class="diagnosis" data-issue-id="${escapeHtml(issue.id)}">
      <div class="diagnosis-top">
        <button class="back-link" type="button" data-close-issue>${icon('arrow-left')}<span>Close check</span></button>
        <span class="status-chip status-check">${icon('target', 'icon icon-xs')} Guided check</span>
      </div>

      <header class="diagnosis-head">
        <p class="eyebrow">Possible causes · not a definitive diagnosis</p>
        <h2>${escapeHtml(issue.title)}</h2>
        <p class="diagnosis-summary">${escapeHtml(issue.summary)}</p>
        <div class="tag-row">
          ${parts
            .map(
              (part) => `
            <button class="part-tag part-tag-btn" type="button" data-select-part="${escapeHtml(part.id)}" data-focus-part="true">
              ${icon('cube', 'icon icon-xs')}${escapeHtml(part.name)}
            </button>`
            )
            .join('')}
        </div>
      </header>

      ${
        (issue.warnings || []).length
          ? `<section class="diagnosis-warnings" aria-label="Safety notes">${issue.warnings.map(warningCard).join('')}</section>`
          : ''
      }

      ${answered.length ? `<div class="trail-wrap"><span class="kicker">Your answers</span>${renderAnswerTrail(answered)}</div>` : ''}

      <div class="diagnosis-body">${body}</div>

      ${
        answered.length || complete
          ? `<div class="diagnosis-actions">
              <button class="btn btn-ghost btn-sm" type="button" data-reset-diagnosis>${icon('reset', 'icon icon-sm')}<span>Start over</span></button>
            </div>`
          : ''
      }

      <p class="diagnosis-disclaimer">${icon('info', 'icon icon-xs')}<span>This tool lists possible causes from researched checks. It cannot hear, see or test your bike. When in doubt — especially with brakes, steering or carbon parts — consult a qualified mechanic.</span></p>
    </div>`;
}
