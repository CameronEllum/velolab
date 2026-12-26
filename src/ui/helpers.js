export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function icon(name, className = 'icon') {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

export function formatDate(isoDate) {
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

const SEVERITY_META = {
  danger: { label: 'Stop & inspect', icon: 'warning', className: 'danger' },
  caution: { label: 'Caution', icon: 'warning', className: 'caution' },
  info: { label: 'Good to know', icon: 'info', className: 'info' },
};

export function warningCard(warning) {
  if (!warning) return '';
  const meta = SEVERITY_META[warning.severity] || SEVERITY_META.info;
  return `
    <div class="alert alert-${meta.className}" role="note">
      <span class="alert-icon">${icon(meta.icon)}</span>
      <div class="alert-copy">
        <span class="alert-label">${meta.label}</span>
        <p>${escapeHtml(warning.text)}</p>
      </div>
    </div>`;
}

export function emptyState({ iconName = 'info', title, copy, action = '' }) {
  return `
    <div class="empty-state">
      <span class="empty-icon">${icon(iconName)}</span>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(copy)}</p>
      ${action}
    </div>`;
}
