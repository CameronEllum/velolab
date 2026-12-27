import assemblies from '../content/assemblies.json';
import parts from '../content/parts.json';
import issues from '../content/issues.json';
import guides from '../content/guides.json';
import sources from '../content/sources.json';
import { createRepository } from '../data/contentRepository.js';
import { createBikeSearch } from '../search/search.js';
import { createStore, initialState } from '../state/store.js';
import { assetUrl } from '../utils/assetUrl.js';
import { escapeHtml, formatDate, icon, pluralize, warningCard } from './helpers.js';
import { renderGuideArticle, renderGuideCard, renderSources } from './guideView.js';
import { renderDiagnosis } from './diagnosisView.js';

const SEARCH_SUGGESTIONS = [
  'brakes squeeling',
  'gears jumping',
  'clicking while pedaling',
  'wheel rubbing',
  'loose headset',
  'worn chain',
];

const ISSUE_ICONS = {
  'brake-squeal': 'warning',
  'gear-skipping': 'reset',
  'pedal-click': 'wrench',
  'wheel-rub': 'isolate',
  'headset-play': 'target',
  'chain-wear': 'link',
};

const KIND_META = {
  issue: { label: 'Issue', icon: 'target' },
  guide: { label: 'Guide', icon: 'book' },
  part: { label: 'Part', icon: 'cube' },
};

const clamp01 = (value) => Math.min(1, Math.max(0, value));
const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export class App {
  constructor() {
    this.repo = createRepository({ parts, assemblies, issues, guides, sources });
    this.search = createBikeSearch(this.repo);
    this.store = createStore({ ...initialState });
    this.scene = null;
    this.onRetryModel = null;
    this.searchResultItems = [];
    this.searchActiveIndex = -1;
    this.explodeRaf = null;
    this.toastTimer = null;
    this.lastInspectorKey = '';
    this.dom = this.cacheDom();
    this.mobileQuery = window.matchMedia('(max-width: 980px)');
  }

  cacheDom() {
    const byId = (id) => {
      const element = document.getElementById(id);
      if (!element) throw new Error(`Missing required element #${id}`);
      return element;
    };
    return {
      app: byId('app'),
      exploreView: byId('exploreView'),
      libraryView: byId('libraryView'),
      navExplore: byId('navExplore'),
      navLibrary: byId('navLibrary'),
      brandBtn: byId('brandBtn'),
      searchTrigger: byId('searchTrigger'),
      searchIconBtn: byId('searchIconBtn'),
      aboutBtn: byId('aboutBtn'),
      componentsBtn: byId('componentsBtn'),
      rail: byId('rail'),
      railScrim: byId('railScrim'),
      railCloseBtn: byId('railCloseBtn'),
      railSearchLink: byId('railSearchLink'),
      assemblyTree: byId('assemblyTree'),
      partCount: byId('partCount'),
      stage: byId('stage'),
      canvas: byId('bikeCanvas'),
      labelLayer: byId('labelLayer'),
      stageLoading: byId('stageLoading'),
      stageError: byId('stageError'),
      stageErrorText: byId('stageErrorText'),
      errorLibraryBtn: byId('errorLibraryBtn'),
      errorRetryBtn: byId('errorRetryBtn'),
      modelChipText: byId('modelChipText'),
      stageHint: byId('stageHint'),
      explodeRange: byId('explodeRange'),
      explodeValue: byId('explodeValue'),
      explodeBtn: byId('explodeBtn'),
      assembleBtn: byId('assembleBtn'),
      isolateBtn: byId('isolateBtn'),
      labelsBtn: byId('labelsBtn'),
      detailsBtn: byId('detailsBtn'),
      resetBtn: byId('resetBtn'),
      inspector: byId('inspector'),
      inspectorBody: byId('inspectorBody'),
      sheetHandle: byId('sheetHandle'),
      mobileDock: byId('mobileDock'),
      mobileDockEyebrow: byId('mobileDockEyebrow'),
      mobileDockLabel: byId('mobileDockLabel'),
      searchDialog: byId('searchDialog'),
      searchCloseBtn: byId('searchCloseBtn'),
      searchInput: byId('searchInput'),
      searchResults: byId('searchResults'),
      aboutDialog: byId('aboutDialog'),
      aboutContent: byId('aboutContent'),
      aboutCloseBtn: byId('aboutCloseBtn'),
      figureDialog: byId('figureDialog'),
      figureTitle: byId('figureTitle'),
      figureImg: byId('figureImg'),
      figureCaption: byId('figureCaption'),
      figureCloseBtn: byId('figureCloseBtn'),
      toast: byId('toast'),
    };
  }

  init() {
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
    const kbd = this.dom.searchTrigger.querySelector('kbd');
    if (kbd && isMac) kbd.textContent = '⌘K';

    this.renderTree();
    this.bindEvents();
    this.populateAbout();

    this.store.subscribe((state, previous) => this.onState(state, previous));
    this.renderAll();

    this.mobileQuery.addEventListener?.('change', (event) => {
      if (!event.matches) {
        if (this.store.get().railOpen) this.store.set({ railOpen: false });
        this.dom.railScrim.hidden = true;
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* Wiring                                                            */
  /* ---------------------------------------------------------------- */

  bindEvents() {
    const d = this.dom;

    d.navExplore.addEventListener('click', () => this.setView('explore'));
    d.navLibrary.addEventListener('click', () => this.setView('library'));
    d.brandBtn.addEventListener('click', () => this.setView('explore'));
    d.aboutBtn.addEventListener('click', () => this.openAbout());
    d.errorLibraryBtn.addEventListener('click', () => this.setView('library'));
    d.errorRetryBtn.addEventListener('click', () => this.onRetryModel?.());

    d.searchTrigger.addEventListener('click', () => this.openSearch());
    d.searchIconBtn.addEventListener('click', () => this.openSearch());
    d.railSearchLink.addEventListener('click', () => {
      this.store.set({ railOpen: false });
      this.openSearch();
    });

    // Mobile drawers / sheet
    d.componentsBtn.addEventListener('click', () => {
      const state = this.store.get();
      const shouldOpen = state.view !== 'explore' ? true : !state.railOpen;
      this.store.set({
        view: 'explore',
        railOpen: shouldOpen,
        mobileSheetOpen: false,
      });
    });
    d.railCloseBtn.addEventListener('click', () => this.store.set({ railOpen: false }));
    d.railScrim.addEventListener('click', () => this.store.set({ railOpen: false }));
    d.mobileDock.addEventListener('click', () => this.store.set({ mobileSheetOpen: true }));
    d.sheetHandle.addEventListener('click', () => this.store.set({ mobileSheetOpen: false }));

    // Stage HUD
    d.explodeRange.addEventListener('input', () => {
      this.cancelExplodeAnimation();
      this.store.set({ explodeAmount: clamp01(Number(d.explodeRange.value) / 100) });
    });
    d.explodeBtn.addEventListener('click', () => this.animateExplosionTo(1));
    d.assembleBtn.addEventListener('click', () => this.animateExplosionTo(0));
    d.isolateBtn.addEventListener('click', () => this.toggleIsolate());
    d.labelsBtn.addEventListener('click', () => {
      const next = !this.store.get().labelsEnabled;
      this.store.set({
        labelsEnabled: next,
        detailsEnabled: next ? false : this.store.get().detailsEnabled,
      });
    });
    d.detailsBtn.addEventListener('click', () => {
      const current = this.store.get();
      const next = !current.detailsEnabled;
      this.store.set({
        detailsEnabled: next,
        labelsEnabled: next ? false : current.labelsEnabled,
      });
      // Turning on Tubes with a detailed part selected: frame it so its
      // callouts have room instead of stacking on the whole-bike view.
      if (
        next &&
        current.selectedPartId &&
        !current.isolatedPartId &&
        this.scene?.hasSubLabels?.(current.selectedPartId)
      ) {
        this.scene.focusPart(current.selectedPartId);
      }
    });
    d.resetBtn.addEventListener('click', () => {
      if (this.scene) {
        this.scene.resetView();
        this.showToast('Camera reset to the studio view');
      }
    });

    // Delegated content clicks
    document.addEventListener('click', (event) => this.onDocumentClick(event));

    // Search dialog
    d.searchInput.addEventListener('input', () => this.renderSearchResults(d.searchInput.value));
    d.searchInput.addEventListener('keydown', (event) => this.onSearchKeydown(event));
    d.searchResults.addEventListener('click', (event) => this.onSearchResultsClick(event));
    d.searchResults.addEventListener('mousemove', (event) => {
      const item = event.target.closest?.('.search-result');
      if (!item) return;
      const index = Number(item.dataset.index);
      if (Number.isInteger(index) && index !== this.searchActiveIndex) this.setSearchActive(index);
    });
    d.searchCloseBtn.addEventListener('click', () => d.searchDialog.close());
    d.searchDialog.addEventListener('click', (event) => {
      if (event.target === d.searchDialog) d.searchDialog.close();
    });

    // About dialog
    d.aboutCloseBtn.addEventListener('click', () => d.aboutDialog.close());
    d.aboutDialog.addEventListener('click', (event) => {
      if (event.target === d.aboutDialog) d.aboutDialog.close();
    });
    d.aboutDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      d.aboutDialog.close();
    });

    // Figure dialog
    d.figureCloseBtn.addEventListener('click', () => d.figureDialog.close());
    d.figureDialog.addEventListener('click', (event) => {
      if (event.target === d.figureDialog) d.figureDialog.close();
    });

    // Global keyboard shortcuts
    document.addEventListener('keydown', (event) => this.onGlobalKeydown(event));
  }

  onState(state, previous) {
    const changed = (key) => state[key] !== previous[key];

    if (changed('view')) {
      this.updateViewVisibility(state);
    }
    if ((changed('view') || changed('libraryGuideId')) && state.view === 'library') {
      this.renderLibrary(state);
    }
    if (changed('libraryGuideId') && state.view === 'explore') {
      // no-op: library guide id is only used by the library view
    }

    const inspectorChanged =
      changed('selectedPartId') ||
      changed('activeIssueId') ||
      changed('activeGuideId') ||
      changed('inspectorTab') ||
      changed('diagnosisAnswers') ||
      changed('isolatedPartId') ||
      changed('modelStatus');

    if (inspectorChanged) {
      this.renderInspector(state);
    }
    if (changed('selectedPartId') || changed('activeIssueId') || changed('activeGuideId')) {
      this.updateTreeActive(state);
    }
    if (changed('explodeAmount')) {
      this.updateExplodeUI(state);
    }
    if (
      changed('isolatedPartId') ||
      changed('labelsEnabled') ||
      changed('detailsEnabled') ||
      changed('selectedPartId') ||
      changed('modelStatus')
    ) {
      this.updateToolStates(state);
    }
    if (changed('mobileSheetOpen')) {
      this.updateSheetState(state);
      this.updateMobileDock(state);
    }
    if (changed('railOpen')) {
      this.updateRailState(state);
    }
    if (
      changed('selectedPartId') ||
      changed('activeIssueId') ||
      changed('activeGuideId') ||
      changed('view')
    ) {
      this.updateMobileDock(state);
    }
    if (changed('selectedPartId') || changed('activeIssueId') || changed('activeGuideId')) {
      this.updateTitle(state);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Initial render + view state                                       */
  /* ---------------------------------------------------------------- */

  renderAll() {
    const state = this.store.get();
    this.updateViewVisibility(state);
    this.renderInspector(state);
    this.updateTreeActive(state);
    this.updateExplodeUI(state);
    this.updateToolStates(state);
    this.updateSheetState(state);
    this.updateRailState(state);
    this.updateMobileDock(state);
    this.updateTitle(state);
    if (state.view === 'library') this.renderLibrary(state);
  }

  updateViewVisibility(state) {
    const isLibrary = state.view === 'library';
    this.dom.exploreView.hidden = isLibrary;
    this.dom.libraryView.hidden = !isLibrary;
    document.body.dataset.view = state.view;
    this.dom.navExplore.classList.toggle('is-active', !isLibrary);
    this.dom.navLibrary.classList.toggle('is-active', isLibrary);
    this.dom.navExplore.setAttribute('aria-current', !isLibrary ? 'page' : 'false');
    this.dom.navLibrary.setAttribute('aria-current', isLibrary ? 'page' : 'false');
  }

  setView(view) {
    if (view !== 'explore' && view !== 'library') return;
    const state = this.store.get();
    if (state.view === view) {
      if (view === 'library') this.renderLibrary(state);
      return;
    }
    this.store.set({
      view,
      railOpen: false,
      mobileSheetOpen: false,
      hoveredPartId: null,
    });
    if (view === 'library') {
      this.dom.libraryView.scrollTop = 0;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Model lifecycle hooks (called by main.js)                         */
  /* ---------------------------------------------------------------- */

  attachScene(scene) {
    this.scene = scene;
    this.dom.stage.classList.remove('has-error');
    this.dom.stage.classList.add('is-ready');
    this.dom.stageLoading.hidden = true;
    this.dom.stageError.hidden = true;
    this.dom.modelChipText.textContent = 'Live 3D';
    this.store.set({ modelStatus: 'ready' });
  }

  handleModelError(message) {
    const text =
      message ||
      'The interactive model could not start on this device. The component list, repair library and symptom search still work.';
    this.dom.stage.classList.remove('is-ready');
    this.dom.stage.classList.add('has-error');
    this.dom.stageLoading.hidden = true;
    this.dom.stageError.hidden = false;
    this.dom.stageErrorText.textContent = text;
    this.dom.modelChipText.textContent = '3D unavailable';
    this.store.set({ modelStatus: 'error', hoveredPartId: null });
  }

  dismissModelErrorForRetry() {
    this.dom.stage.classList.remove('has-error');
    this.dom.stageError.hidden = true;
    this.dom.stageLoading.hidden = false;
    this.dom.modelChipText.textContent = 'Loading 3D';
    this.store.set({ modelStatus: 'loading' });
  }

  /* ---------------------------------------------------------------- */
  /* Navigation actions                                                */
  /* ---------------------------------------------------------------- */

  selectPart(id, options = {}) {
    const part = this.repo.getPart(id);
    if (!part) return;
    const state = this.store.get();
    const mobile = this.mobileQuery.matches;
    const source = options.source || 'inspector';
    const shouldOpenSheet =
      options.openSheet ?? (mobile && source !== 'canvas');
    this.store.set({
      view: 'explore',
      selectedPartId: id,
      activeIssueId: null,
      activeGuideId: null,
      inspectorTab: options.tab || 'overview',
      diagnosisAnswers: {},
      isolatedPartId:
        state.isolatedPartId && state.isolatedPartId !== id ? null : state.isolatedPartId,
      railOpen: false,
      mobileSheetOpen: shouldOpenSheet,
    });
    this.scrollInspectorTop();
    const detailsAutoFocus =
      this.store.get().detailsEnabled && this.scene?.hasSubLabels?.(id);
    if ((options.focus || detailsAutoFocus) && this.scene) this.scene.focusPart(id);
  }

  handleCanvasEmptyClick() {
    const state = this.store.get();
    if (!state.selectedPartId && !state.activeIssueId && !state.activeGuideId) return;
    this.store.set({
      selectedPartId: null,
      activeIssueId: null,
      activeGuideId: null,
      hoveredPartId: null,
      inspectorTab: 'overview',
      diagnosisAnswers: {},
      isolatedPartId: null,
      mobileSheetOpen: false,
    });
    // Clicking empty space in Tubes mode returns to the whole-bike overview,
    // where the frame anatomy callouts make sense again.
    if (state.detailsEnabled && this.scene) this.scene.resetView();
  }

  openIssue(id) {
    const issue = this.repo.getIssue(id);
    if (!issue) return;
    this.store.set({
      view: 'explore',
      activeIssueId: id,
      activeGuideId: null,
      selectedPartId: issue.partIds[0] || null,
      diagnosisAnswers: {},
      inspectorTab: 'issues',
      isolatedPartId: null,
      railOpen: false,
      mobileSheetOpen: this.mobileQuery.matches ? true : this.store.get().mobileSheetOpen,
    });
    this.scrollInspectorTop();
    this.updateMobileDock(this.store.get());
  }

  closeIssue() {
    this.store.set({
      activeIssueId: null,
      diagnosisAnswers: {},
      inspectorTab: 'issues',
    });
  }

  answerQuestion(questionId, value) {
    const state = this.store.get();
    const issue = this.repo.getIssue(state.activeIssueId);
    if (!issue) return;
    this.store.set({
      diagnosisAnswers: { ...state.diagnosisAnswers, [questionId]: value },
    });
    this.scrollDiagnosisToTop();
  }

  changeAnswer(questionId) {
    const state = this.store.get();
    const issue = this.repo.getIssue(state.activeIssueId);
    if (!issue) return;
    const next = { ...state.diagnosisAnswers };
    let found = false;
    for (const question of issue.questions) {
      if (question.id === questionId) found = true;
      if (found) delete next[question.id];
    }
    this.store.set({ diagnosisAnswers: next });
    this.scrollDiagnosisToTop();
  }

  resetDiagnosis() {
    this.store.set({ diagnosisAnswers: {} });
    this.scrollDiagnosisToTop();
  }

  openGuideInInspector(id, options = {}) {
    const guide = this.repo.getGuide(id);
    if (!guide) return;
    const state = this.store.get();
    const selected = options.partId || guide.partIds[0] || state.selectedPartId;
    this.store.set({
      view: 'explore',
      activeGuideId: id,
      activeIssueId: options.keepIssue ? state.activeIssueId : null,
      selectedPartId: selected,
      inspectorTab: 'repairs',
      diagnosisAnswers: options.keepIssue ? state.diagnosisAnswers : {},
      railOpen: false,
      mobileSheetOpen: this.mobileQuery.matches ? true : state.mobileSheetOpen,
    });
    this.scrollInspectorTop();
    this.updateMobileDock(this.store.get());
  }

  guideBack() {
    const state = this.store.get();
    if (state.activeIssueId) {
      this.store.set({ activeGuideId: null, inspectorTab: 'issues' });
    } else {
      this.store.set({ activeGuideId: null, inspectorTab: 'repairs' });
    }
    this.scrollInspectorTop();
  }

  openLibraryGuide(id) {
    if (!this.repo.getGuide(id)) return;
    this.store.set({ view: 'library', libraryGuideId: id, railOpen: false, mobileSheetOpen: false });
    this.dom.libraryView.scrollTop = 0;
  }

  libraryOverview() {
    this.store.set({ libraryGuideId: null });
    this.dom.libraryView.scrollTop = 0;
  }

  toggleIsolate() {
    const state = this.store.get();
    if (!state.selectedPartId) {
      this.showToast('Select a part first to isolate it');
      return;
    }
    const next = state.isolatedPartId === state.selectedPartId ? null : state.selectedPartId;
    this.store.set({ isolatedPartId: next });
  }

  focusSelectedPart() {
    const state = this.store.get();
    if (state.selectedPartId && this.scene) this.scene.focusPart(state.selectedPartId);
  }

  /* ---------------------------------------------------------------- */
  /* Assembly tree                                                     */
  /* ---------------------------------------------------------------- */

  renderTree() {
    const groups = this.repo.groupedParts;
    this.dom.partCount.textContent = String(this.repo.parts.length);
    this.dom.assemblyTree.innerHTML = groups
      .map(
        (group) => `
      <section class="tree-group" aria-label="${escapeHtml(group.label)}">
        <div class="tree-group-head">
          <span class="tree-group-label">${escapeHtml(group.label)}</span>
          <span class="tree-group-count">${group.parts.length}</span>
        </div>
        <div class="tree-list">
          ${group.parts
            .map((part) => {
              const hasGuide = this.repo.guidesForPart(part.id).length > 0;
              return `
              <button class="tree-item" type="button" data-select-tree="${escapeHtml(part.id)}" aria-pressed="false" title="${escapeHtml(group.blurb)}">
                <span class="tree-item-dot${hasGuide ? ' has-guide' : ''}"></span>
                <span class="tree-item-name">${escapeHtml(part.name)}</span>
                ${hasGuide ? '<span class="tree-item-badge">Guide</span>' : ''}
                ${icon('chevron', 'icon icon-xs tree-item-chevron')}
              </button>`;
            })
            .join('')}
        </div>
      </section>`
      )
      .join('');
  }

  updateTreeActive(state) {
    const items = this.dom.assemblyTree.querySelectorAll('[data-select-tree]');
    for (const item of items) {
      const active = item.dataset.selectTree === state.selectedPartId;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  /* ---------------------------------------------------------------- */
  /* Inspector rendering                                               */
  /* ---------------------------------------------------------------- */

  inspectorHtml(state) {
    if (state.activeGuideId) {
      const guide = this.repo.getGuide(state.activeGuideId);
      if (guide) return renderGuideArticle(guide, this.repo, { mode: 'inspector' });
    }
    if (state.activeIssueId) {
      const issue = this.repo.getIssue(state.activeIssueId);
      if (issue) return renderDiagnosis(issue, state.diagnosisAnswers, this.repo);
    }
    if (state.selectedPartId) {
      const part = this.repo.getPart(state.selectedPartId);
      if (part) return this.buildPartInspector(part, state);
    }
    return this.buildWelcomeInspector();
  }

  renderInspector(state = this.store.get()) {
    const html = this.inspectorHtml(state);
    this.dom.inspectorBody.innerHTML = html;
  }

  issueCard(issue) {
    const iconName = ISSUE_ICONS[issue.id] || 'target';
    const parts = issue.partIds.map((id) => this.repo.getPart(id)).filter(Boolean);
    return `
      <button class="issue-card" type="button" data-open-issue="${escapeHtml(issue.id)}">
        <span class="issue-card-icon">${icon(iconName)}</span>
        <span class="issue-card-main">
          <span class="issue-card-title">${escapeHtml(issue.title)}</span>
          <span class="issue-card-copy">${escapeHtml(issue.summary)}</span>
          <span class="part-tag-row">
            ${parts.map((part) => `<span class="part-tag">${escapeHtml(part.name)}</span>`).join('')}
          </span>
        </span>
        <span class="issue-card-arrow">${icon('arrow-right', 'icon icon-sm')}</span>
      </button>`;
  }

  buildWelcomeInspector() {
    const quickIssues = this.repo.issues.slice(0, 4);
    return `
      <div class="inspector-empty">
        <p class="eyebrow">Inspector</p>
        <h2 class="welcome-title">Pick a part.<br /><span>Find the fix.</span></h2>
        <p class="welcome-copy">Click any component on the bike or choose it from the assembly index. Not sure where to start? Begin with what you notice on the road.</p>
        <button class="btn btn-primary btn-wide" type="button" data-open-search>
          ${icon('search')}<span>Describe a symptom</span>
        </button>

        <section class="welcome-section" aria-label="Common symptom checks">
          <div class="section-heading">
            <span class="section-kicker">${icon('target')} Guided checks</span>
            <h3>What is it doing?</h3>
          </div>
          <div class="mini-issue-list">
            ${quickIssues
              .map(
                (issue) => `
              <button class="mini-issue" type="button" data-open-issue="${escapeHtml(issue.id)}">
                <span class="mini-issue-icon">${icon(ISSUE_ICONS[issue.id] || 'target')}</span>
                <span class="mini-issue-copy">
                  <strong>${escapeHtml(issue.title)}</strong>
                  <small>${escapeHtml(issue.partIds.map((id) => this.repo.getPart(id)?.name).filter(Boolean).slice(0, 2).join(' · '))}</small>
                </span>
                ${icon('arrow-right', 'icon icon-sm')}
              </button>`
              )
              .join('')}
          </div>
        </section>

        <button class="welcome-feature" type="button" data-open-guide="${escapeHtml(this.repo.guides[0].id)}">
          <span class="welcome-feature-icon">${icon('book')}</span>
          <span class="welcome-feature-copy">
            <span class="eyebrow">Featured guide</span>
            <strong>${escapeHtml(this.repo.guides[0].title)}</strong>
            <small>${escapeHtml(this.repo.guides[0].difficulty)} · ${escapeHtml(this.repo.guides[0].time)} · original diagram included</small>
          </span>
          ${icon('arrow-right', 'icon icon-sm')}
        </button>

        <p class="welcome-tip">${icon('info', 'icon icon-xs')}<span>Drag to orbit, scroll to zoom, and press <kbd>Ctrl</kbd> <kbd>K</kbd> to search from anywhere.</span></p>
      </div>`;
  }

  buildPartInspector(part, state) {
    const guides = this.repo.guidesForPart(part.id);
    const relatedIssues = this.repo.issuesForPart(part.id);
    const assembly = this.repo.getAssembly(part.assembly);
    const isolated = state.isolatedPartId === part.id;
    const tab = state.inspectorTab || 'overview';
    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'issues', label: 'Issues', count: relatedIssues.length },
      { id: 'repairs', label: 'Repairs', count: guides.length },
      { id: 'specs', label: 'Specs' },
    ];

    const statusChip = guides.length
      ? `<span class="status-chip status-available">${icon('check', 'icon icon-xs')} Guide available</span>`
      : `<span class="status-chip status-pending">${icon('book', 'icon icon-xs')} No guide yet</span>`;

    let panel = '';

    if (tab === 'overview') {
      const primaryIssue = relatedIssues[0];
      const content = [
        `<p class="part-summary">${escapeHtml(part.summary)}</p>`,
        `<div class="stat-row">
           <div class="stat-card"><span class="stat-label">Assembly</span><span class="stat-value">${escapeHtml(assembly?.label || part.assembly)}</span></div>
           <div class="stat-card"><span class="stat-label">Guides</span><span class="stat-value stat-num">${String(guides.length).padStart(2, '0')}</span></div>
           <div class="stat-card"><span class="stat-label">Checks</span><span class="stat-value stat-num">${String(relatedIssues.length).padStart(2, '0')}</span></div>
         </div>`,
        `<div class="action-row">
           <button class="btn btn-primary" type="button" data-focus-selected ${this.scene && state.modelStatus === 'ready' ? '' : 'disabled'}>${icon('target')}<span>Focus on bike</span></button>
           <button class="btn btn-ghost${isolated ? ' is-active' : ''}" type="button" data-toggle-isolate aria-pressed="${isolated}" ${this.scene && state.modelStatus === 'ready' ? '' : 'disabled'}>${icon('isolate')}<span>${isolated ? 'Show all' : 'Isolate'}</span></button>
         </div>`,
      ];

      if (guides.length) {
        content.push(`
          <section class="inspector-section" aria-label="Illustrated guide">
            <div class="section-heading">
              <span class="section-kicker">${icon('book')} Illustrated guide</span>
              <h3>Ready when you are</h3>
            </div>
            ${renderGuideCard(guides[0], this.repo, { compact: true })}
          </section>`);
      } else {
        content.push(`
          <div class="pending-card">
            <span class="pending-icon">${icon('book')}</span>
            <div>
              <strong>No illustrated guide for this part yet</strong>
              <p>The library grows one component family at a time. Specs and any related symptom checks are still available here.</p>
            </div>
          </div>`);
      }

      if (primaryIssue) {
        content.push(`
          <section class="inspector-section" aria-label="Related symptom check">
            <div class="section-heading">
              <span class="section-kicker">${icon('target')} Related symptom</span>
              <h3>Hear or feel something odd?</h3>
            </div>
            ${this.issueCard(primaryIssue)}
          </section>`);
      }

      panel = content.join('');
    } else if (tab === 'issues') {
      panel = relatedIssues.length
        ? `<div class="card-stack">${relatedIssues.map((issue) => this.issueCard(issue)).join('')}</div>
           <p class="panel-note">${icon('info', 'icon icon-xs')}<span>These checks narrow down possible causes. They are not a definitive diagnosis.</span></p>`
        : `<div class="empty-state is-inline">
             <span class="empty-icon">${icon('target')}</span>
             <h3>No symptom checks linked yet</h3>
             <p>No researched symptom entries point to this part so far. Try searching a phrase like “wheel rubbing” or browse the repair library.</p>
             <button class="btn btn-ghost btn-sm" type="button" data-open-search>${icon('search', 'icon icon-sm')}<span>Search symptoms</span></button>
           </div>`;
    } else if (tab === 'repairs') {
      panel = guides.length
        ? `<div class="card-stack">${guides.map((guide) => renderGuideCard(guide, this.repo)).join('')}</div>
           <p class="panel-note">${icon('info', 'icon icon-xs')}<span>Every guide states its exact applicability, lists its sources and was last reviewed ${escapeHtml(formatDate(guides[0].lastReviewed))}.</span></p>`
        : `<div class="empty-state is-inline">
             <span class="empty-icon">${icon('book')}</span>
             <h3>No illustrated guide yet</h3>
             <p>This part is in the library queue. Guides are added one component family at a time, each with an original diagram and cited sources.</p>
             ${
               relatedIssues.length
                 ? `<button class="btn btn-ghost btn-sm" type="button" data-tab="issues">${icon('target', 'icon icon-sm')}<span>View related checks</span></button>`
                 : ''
             }
           </div>`;
    } else if (tab === 'specs') {
      panel = `
        <dl class="spec-list">
          ${(part.specs || [])
            .map(
              (spec) => `
            <div class="spec-row">
              <dt>${escapeHtml(spec.label)}</dt>
              <dd>${escapeHtml(spec.value)}</dd>
            </div>`
            )
            .join('')}
        </dl>
        <p class="panel-note">${icon('info', 'icon icon-xs')}<span>Specifications refer to the reference build where stated. Always confirm the model marking on your own component before ordering parts or applying torque values.</span></p>
        ${renderSources(part.sourceIds, this.repo)}`;
    }

    return `
      <div class="part-inspector">
        <header class="part-head">
          <div class="part-topline">
            <span class="eyebrow">${escapeHtml(assembly?.label || 'Component')} <span class="sep">/</span> ${escapeHtml(part.assembly === 'contact' || part.assembly === 'cockpit' ? 'Contact point' : 'Assembly')}</span>
            ${statusChip}
          </div>
          <h2 class="part-title">${escapeHtml(part.name)}</h2>
        </header>

        <div class="tabs" role="tablist" aria-label="${escapeHtml(part.name)} details">
          ${tabs
            .map((item) => {
              const active = item.id === tab;
              return `
              <button
                class="tab-btn${active ? ' is-active' : ''}"
                type="button"
                role="tab"
                id="tab-${item.id}"
                data-tab="${item.id}"
                aria-selected="${active ? 'true' : 'false'}"
                aria-controls="inspectorTabPanel"
                tabindex="${active ? '0' : '-1'}"
              >
                <span>${escapeHtml(item.label)}</span>
                ${typeof item.count === 'number' && item.count > 0 ? `<span class="tab-count">${item.count}</span>` : ''}
              </button>`;
            })
            .join('')}
        </div>

        <div class="tab-panel" id="inspectorTabPanel" role="tabpanel" aria-labelledby="tab-${tab}" tabindex="0">
          ${panel}
        </div>
      </div>`;
  }

  /* ---------------------------------------------------------------- */
  /* Library view                                                      */
  /* ---------------------------------------------------------------- */

  renderLibrary(state = this.store.get()) {
    const activeGuide = state.libraryGuideId ? this.repo.getGuide(state.libraryGuideId) : null;
    const guideCount = this.repo.guides.length;
    const issueCount = this.repo.issues.length;
    const partCount = this.repo.parts.length;
    const sourceCount = this.repo.sources.length;

    const sideGuides = this.repo.guides
      .map(
        (guide, index) => `
        <button class="lib-guide-link${activeGuide?.id === guide.id ? ' is-active' : ''}" type="button" data-open-guide="${escapeHtml(guide.id)}">
          <span class="lib-num">${String(index + 1).padStart(2, '0')}</span>
          <span class="lib-guide-copy">
            <span class="lib-guide-title">${escapeHtml(guide.title)}</span>
            <span class="lib-guide-meta">${escapeHtml(guide.difficulty)} · ${escapeHtml(guide.time)}</span>
          </span>
        </button>`
      )
      .join('');

    const sideIssues = this.repo.issues
      .map(
        (issue) => `
        <button class="lib-issue-link" type="button" data-open-issue="${escapeHtml(issue.id)}">
          <span class="lib-issue-dot">${icon(ISSUE_ICONS[issue.id] || 'target', 'icon icon-xs')}</span>
          <span>${escapeHtml(issue.title)}</span>
        </button>`
      )
      .join('');

    let main = '';
    if (activeGuide) {
      main = `
        <div class="library-main-inner">
          <div class="library-crumb-row">
            <button class="back-link" type="button" data-library-overview>${icon('arrow-left')}<span>All guides</span></button>
            <button class="btn btn-primary btn-sm" type="button" data-open-guide-inspector="${escapeHtml(activeGuide.id)}">
              ${icon('cube', 'icon icon-sm')}<span>Open beside the 3D bike</span>
            </button>
          </div>
          ${renderGuideArticle(activeGuide, this.repo, { mode: 'library' })}
        </div>`;
      document.title = `${activeGuide.title} — VeloLab Repair Library`;
    } else {
      main = `
        <div class="library-main-inner library-overview">
          <header class="library-hero">
            <div>
              <p class="eyebrow">Original diagrams · cited procedures</p>
              <h1>Know what's wrong.<br /><span>See how to fix it.</span></h1>
              <p class="library-hero-copy">Every guide begins with the component maker's own instructions, then becomes an original diagram and a plain-language procedure you can actually follow in the workshop.</p>
              <div class="hero-actions">
                <button class="btn btn-primary" type="button" data-open-guide="${escapeHtml(this.repo.guides[0].id)}">
                  ${icon('book')}<span>Start with a guide</span>
                </button>
                <button class="btn btn-ghost" type="button" data-open-search>
                  ${icon('search')}<span>Search a symptom</span>
                </button>
              </div>
            </div>
            <div class="library-stats" aria-label="Library coverage">
              <div class="lib-stat"><span class="lib-stat-num">${String(guideCount).padStart(2, '0')}</span><span class="lib-stat-label">Illustrated guides</span></div>
              <div class="lib-stat"><span class="lib-stat-num">${String(issueCount).padStart(2, '0')}</span><span class="lib-stat-label">Symptom checks</span></div>
              <div class="lib-stat"><span class="lib-stat-num">${String(partCount).padStart(2, '0')}</span><span class="lib-stat-label">Selectable parts</span></div>
              <div class="lib-stat"><span class="lib-stat-num">${String(sourceCount).padStart(2, '0')}</span><span class="lib-stat-label">Source documents</span></div>
            </div>
          </header>

          <section class="library-section" aria-label="Illustrated repair guides">
            <div class="section-heading library-section-head">
              <div>
                <span class="section-kicker">${icon('book')} Step-by-step with diagrams</span>
                <h2>Illustrated repair guides</h2>
              </div>
              <span class="section-count">${pluralize(guideCount, 'guide')}</span>
            </div>
            <div class="guide-card-grid">
              ${this.repo.guides.map((guide) => renderGuideCard(guide, this.repo)).join('')}
            </div>
          </section>

          <section class="library-section" aria-label="Symptom checks">
            <div class="section-heading library-section-head">
              <div>
                <span class="section-kicker">${icon('target')} Search by what you notice</span>
                <h2>What is your bike doing?</h2>
              </div>
              <span class="section-count">${pluralize(issueCount, 'check')}</span>
            </div>
            <div class="symptom-grid">
              ${this.repo.issues
                .map(
                  (issue, index) => `
                <button class="symptom-card" type="button" data-open-issue="${escapeHtml(issue.id)}">
                  <span class="symptom-num">${String(index + 1).padStart(2, '0')}</span>
                  <span class="symptom-copy">
                    <span class="symptom-title">${escapeHtml(issue.title)}</span>
                    <span class="symptom-text">${escapeHtml(issue.summary)}</span>
                    <span class="part-tag-row">
                      ${issue.partIds
                        .map((id) => this.repo.getPart(id))
                        .filter(Boolean)
                        .slice(0, 3)
                        .map((part) => `<span class="part-tag">${escapeHtml(part.name)}</span>`)
                        .join('')}
                    </span>
                  </span>
                  <span class="symptom-go">Check causes ${icon('arrow-right', 'icon icon-sm')}</span>
                </button>`
                )
                .join('')}
            </div>
          </section>

          <section class="library-reference" aria-label="About the reference build">
            <div class="reference-copy">
              <p class="eyebrow">The reference build</p>
              <h2>One clearly defined modern road bike.</h2>
              <p>Guides and specs reference a modern carbon aero road bike with a Shimano 105 Di2 groupset, hydraulic disc brakes and 12-speed gearing. Each guide states its exact applicability, so you can check your own component before turning a bolt.</p>
              <div class="hero-actions">
                <button class="btn btn-ghost btn-sm" type="button" data-open-about>${icon('info', 'icon icon-sm')}<span>About the model, credits &amp; sources</span></button>
                <button class="btn btn-ghost btn-sm" type="button" data-view-explore>${icon('cube', 'icon icon-sm')}<span>Explore the 3D bike</span></button>
              </div>
            </div>
            <div class="reference-specs" aria-label="Reference build summary">
              <div class="ref-row"><span>Frame</span><strong>Carbon aero road, dropped seatstays</strong></div>
              <div class="ref-row"><span>Groupset</span><strong>Shimano 105 Di2 · 2×12 electronic</strong></div>
              <div class="ref-row"><span>Brakes</span><strong>Hydraulic disc · flat mount · mineral oil</strong></div>
              <div class="ref-row"><span>Wheels</span><strong>700C · 28 mm tyres · thru-axle · disc</strong></div>
              <div class="ref-row"><span>3D model</span><strong>Original procedural Three.js model</strong></div>
            </div>
          </section>

          <footer class="library-footer">
            <span>VeloLab MVP · Content reviewed ${escapeHtml(formatDate(this.repo.guides[0].lastReviewed))}</span>
            <span>Independent repair reference. Not affiliated with Shimano or Park Tool.</span>
          </footer>
        </div>`;
      document.title = 'Repair Library — VeloLab';
    }

    this.dom.libraryView.innerHTML = `
      <div class="library-shell${activeGuide ? ' is-reading' : ''}">
        <aside class="library-side" aria-label="Repair library navigation">
          <div class="library-side-head">
            <p class="eyebrow">Knowledge base</p>
            <h2>Repair library</h2>
            <p>Diagrams and procedures built from manufacturer documentation and established repair education.</p>
          </div>
          <nav class="library-nav" aria-label="Library sections">
            <button class="lib-overview-link${activeGuide ? '' : ' is-active'}" type="button" data-library-overview>
              ${icon('layers', 'icon icon-sm')}<span>Library overview</span>
            </button>
            <div class="lib-nav-heading"><span>Illustrated guides</span><span class="count-pill">${guideCount}</span></div>
            <div class="lib-guide-list">${sideGuides}</div>
            <div class="lib-nav-heading"><span>Symptom checks</span><span class="count-pill">${issueCount}</span></div>
            <div class="lib-issue-list">${sideIssues}</div>
          </nav>
          <div class="library-side-foot">
            <button class="ghost-btn side-about-btn" type="button" data-open-about>
              ${icon('info', 'icon icon-sm')}<span>About, credits &amp; sources</span>
            </button>
            <p class="side-disclaimer">Aids inspection and repair. It does not replace the manufacturer's instructions or a qualified mechanic.</p>
          </div>
        </aside>
        <div class="library-main" id="libraryMain">${main}</div>
      </div>`;
  }

  /* ---------------------------------------------------------------- */
  /* Stage HUD                                                         */
  /* ---------------------------------------------------------------- */

  updateExplodeUI(state) {
    const pct = Math.round(clamp01(state.explodeAmount || 0) * 100);
    const { explodeRange, explodeValue } = this.dom;
    explodeRange.value = String(pct);
    explodeRange.style.setProperty('--range-pct', `${pct}%`);
    explodeRange.setAttribute('aria-valuetext', `${pct} percent exploded`);
    explodeValue.textContent = `${pct}%`;
    this.dom.explodeBtn.classList.toggle('is-active', pct >= 99);
    this.dom.assembleBtn.classList.toggle('is-active', pct === 0);
  }

  updateToolStates(state = this.store.get()) {
    const hasModel = state.modelStatus === 'ready' && Boolean(this.scene);
    const disabled = !hasModel;
    const isolated = Boolean(state.isolatedPartId);
    const selectedId = state.selectedPartId;

    this.dom.explodeRange.disabled = disabled;
    this.dom.explodeBtn.disabled = disabled;
    this.dom.assembleBtn.disabled = disabled;
    this.dom.resetBtn.disabled = disabled;
    this.dom.labelsBtn.disabled = disabled;
    this.dom.detailsBtn.disabled = disabled;
    this.dom.isolateBtn.disabled = disabled || !selectedId;

    this.dom.labelsBtn.classList.toggle('is-active', Boolean(state.labelsEnabled));
    this.dom.labelsBtn.setAttribute('aria-pressed', state.labelsEnabled ? 'true' : 'false');

    this.dom.detailsBtn.classList.toggle('is-active', Boolean(state.detailsEnabled));
    this.dom.detailsBtn.setAttribute('aria-pressed', state.detailsEnabled ? 'true' : 'false');

    this.dom.isolateBtn.classList.toggle('is-active', isolated);
    this.dom.isolateBtn.setAttribute('aria-pressed', isolated ? 'true' : 'false');
    this.dom.isolateBtn.innerHTML = `${icon('isolate')}<span>${isolated ? 'Show all' : 'Isolate'}</span>`;

    // Keep the overview action button in sync without rebuilding the whole panel.
    const overviewIsolate = this.dom.inspectorBody.querySelector('[data-toggle-isolate]');
    if (overviewIsolate) {
      overviewIsolate.classList.toggle('is-active', isolated && selectedId === state.isolatedPartId);
      overviewIsolate.setAttribute('aria-pressed', isolated ? 'true' : 'false');
      overviewIsolate.disabled = disabled;
      const label = overviewIsolate.querySelector('span');
      if (label) label.textContent = isolated && selectedId === state.isolatedPartId ? 'Show all' : 'Isolate';
    }
    const focusBtn = this.dom.inspectorBody.querySelector('[data-focus-selected]');
    if (focusBtn) focusBtn.disabled = disabled;
  }

  updateSheetState(state) {
    const open = Boolean(state.mobileSheetOpen);
    this.dom.inspector.classList.toggle('is-open', open);
    this.dom.mobileDock.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('sheet-open', open);
  }

  updateRailState(state) {
    const open = Boolean(state.railOpen);
    this.dom.rail.classList.toggle('is-open', open);
    this.dom.railScrim.hidden = !open;
    this.dom.componentsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('rail-open', open);
  }

  updateMobileDock(state = this.store.get()) {
    let eyebrow = 'Inspector';
    let title = 'Select a part';
    if (state.activeGuideId) {
      eyebrow = 'Repair guide';
      title = this.repo.getGuide(state.activeGuideId)?.title || 'Guide';
    } else if (state.activeIssueId) {
      eyebrow = 'Symptom check';
      title = this.repo.getIssue(state.activeIssueId)?.title || 'Guided check';
    } else if (state.selectedPartId) {
      eyebrow = 'Inspector';
      title = this.repo.getPart(state.selectedPartId)?.name || 'Selected part';
    }
    this.dom.mobileDockEyebrow.textContent = eyebrow;
    this.dom.mobileDockLabel.textContent = title;
    this.dom.mobileDock.setAttribute('aria-expanded', state.mobileSheetOpen ? 'true' : 'false');
  }

  updateTitle(state = this.store.get()) {
    if (state.view === 'library') return;
    if (state.activeGuideId) {
      document.title = `${this.repo.getGuide(state.activeGuideId)?.title || 'Repair guide'} — VeloLab`;
    } else if (state.activeIssueId) {
      document.title = `${this.repo.getIssue(state.activeIssueId)?.title || 'Symptom check'} — VeloLab`;
    } else if (state.selectedPartId) {
      document.title = `${this.repo.getPart(state.selectedPartId)?.name || 'Component'} — VeloLab`;
    } else {
      document.title = 'VeloLab — Modern Road Bike Repair Explorer';
    }
  }

  animateExplosionTo(target) {
    this.cancelExplodeAnimation();
    const from = clamp01(this.store.get().explodeAmount);
    const to = clamp01(target);
    if (Math.abs(to - from) < 0.001) return;
    if (prefersReducedMotion()) {
      this.store.set({ explodeAmount: to });
      return;
    }
    const start = performance.now();
    const duration = 420;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.store.set({ explodeAmount: from + (to - from) * eased });
      if (t < 1) this.explodeRaf = requestAnimationFrame(step);
      else this.explodeRaf = null;
    };
    this.explodeRaf = requestAnimationFrame(step);
  }

  cancelExplodeAnimation() {
    if (this.explodeRaf !== null) {
      cancelAnimationFrame(this.explodeRaf);
      this.explodeRaf = null;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Scroll helpers                                                    */
  /* ---------------------------------------------------------------- */

  scrollInspectorTop() {
    this.dom.inspectorBody.scrollTop = 0;
  }

  scrollDiagnosisToTop() {
    requestAnimationFrame(() => {
      const body = this.dom.inspectorBody;
      const target = body.querySelector('.question-card, .diagnosis-result');
      if (!target) {
        body.scrollTop = 0;
        return;
      }
      // Scroll only the inspector's own scroll container. scrollIntoView() can
      // pick an ancestor or fight the fixed bottom sheet on mobile.
      const bodyRect = body.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const top = Math.max(0, body.scrollTop + targetRect.top - bodyRect.top - 6);
      body.scrollTo({
        top,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    });
  }

  /* ---------------------------------------------------------------- */
  /* Search dialog                                                     */
  /* ---------------------------------------------------------------- */

  openSearch() {
    const dialog = this.dom.searchDialog;
    if (!dialog.open) dialog.showModal();
    this.dom.searchInput.value = '';
    this.renderSearchResults('');
    this.dom.searchInput.focus();
  }

  renderSearchResults(query) {
    const container = this.dom.searchResults;
    const input = this.dom.searchInput;
    this.searchResultItems = [];
    this.searchActiveIndex = -1;
    input.setAttribute('aria-activedescendant', '');
    container.replaceChildren();

    const trimmed = query.trim();
    if (!trimmed) {
      const intro = document.createElement('div');
      intro.className = 'search-intro';
      const heading = document.createElement('p');
      heading.className = 'eyebrow';
      heading.textContent = 'Try a symptom, a part or a repair job';
      const copy = document.createElement('p');
      copy.textContent =
        'Type naturally — spelling slips and workshop slang are okay. Results include guided checks, guides and bike parts.';
      intro.append(heading, copy);
      container.appendChild(intro);

      const chipWrap = document.createElement('div');
      chipWrap.className = 'search-chips';
      for (const suggestion of SEARCH_SUGGESTIONS) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'search-chip';
        chip.dataset.searchSuggestion = suggestion;
        chip.textContent = suggestion;
        chipWrap.appendChild(chip);
      }
      container.appendChild(chipWrap);

      const stats = document.createElement('div');
      stats.className = 'search-scope';
      stats.innerHTML = `
        <span>${icon('target', 'icon icon-xs')} ${this.repo.issues.length} symptom checks</span>
        <span>${icon('book', 'icon icon-xs')} ${this.repo.guides.length} illustrated guides</span>
        <span>${icon('cube', 'icon icon-xs')} ${this.repo.parts.length} components</span>`;
      container.appendChild(stats);
      return;
    }

    const results = this.search.search(trimmed);
    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'search-empty';
      const title = document.createElement('p');
      title.className = 'search-empty-title';
      title.textContent = `No matches for “${trimmed}”`;
      const copy = document.createElement('p');
      copy.textContent =
        'Try fewer words, a different part name, or one of these workshop phrases:';
      const chipWrap = document.createElement('div');
      chipWrap.className = 'search-chips';
      for (const suggestion of SEARCH_SUGGESTIONS) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'search-chip';
        chip.dataset.searchSuggestion = suggestion;
        chip.textContent = suggestion;
        chipWrap.appendChild(chip);
      }
      empty.append(title, copy, chipWrap);
      container.appendChild(empty);
      return;
    }

    let index = 0;
    for (const kind of ['issue', 'guide', 'part']) {
      const groupResults = results.filter((result) => result.kind === kind);
      if (!groupResults.length) continue;
      const meta = KIND_META[kind];
      const group = document.createElement('section');
      group.className = 'search-group';

      const heading = document.createElement('div');
      heading.className = 'search-group-head';
      const headingLabel = document.createElement('span');
      headingLabel.className = 'eyebrow';
      headingLabel.textContent = kind === 'issue' ? 'Guided checks' : kind === 'guide' ? 'Repair guides' : 'Parts';
      const headingCount = document.createElement('span');
      headingCount.className = 'search-group-count';
      headingCount.textContent = String(groupResults.length);
      heading.append(headingLabel, headingCount);

      const list = document.createElement('div');
      list.className = 'search-group-list';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', headingLabel.textContent);

      for (const result of groupResults) {
        const itemIndex = index;
        index += 1;
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'search-result';
        item.id = `search-result-${itemIndex}`;
        item.dataset.index = String(itemIndex);
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', 'false');

        const resultIcon = document.createElement('span');
        resultIcon.className = `search-result-icon kind-${kind}`;
        resultIcon.innerHTML = icon(meta.icon);

        const main = document.createElement('span');
        main.className = 'search-result-main';
        const title = document.createElement('span');
        title.className = 'search-result-title';
        title.textContent = result.title;
        const summary = document.createElement('span');
        summary.className = 'search-result-summary';
        summary.textContent = result.summary;
        main.append(title, summary);

        const badge = document.createElement('span');
        badge.className = `search-result-badge kind-${kind}`;
        badge.textContent = meta.label;

        item.append(resultIcon, main, badge);
        list.appendChild(item);
        this.searchResultItems.push(result);
      }

      group.append(heading, list);
      container.appendChild(group);
    }
  }

  setSearchActive(index) {
    const items = this.dom.searchResults.querySelectorAll('.search-result');
    if (!items.length) return;
    const clamped = ((index % items.length) + items.length) % items.length;
    this.searchActiveIndex = clamped;
    items.forEach((item, itemIndex) => {
      const active = itemIndex === clamped;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    const activeItem = items[clamped];
    this.dom.searchInput.setAttribute('aria-activedescendant', activeItem.id);
    activeItem.scrollIntoView({ block: 'nearest' });
  }

  onSearchKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.dom.searchDialog.close();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!this.searchResultItems.length) return;
      const next = this.searchActiveIndex < 0 ? 0 : this.searchActiveIndex + 1;
      this.setSearchActive(next);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.searchResultItems.length) return;
      if (this.searchActiveIndex < 0) this.setSearchActive(this.searchResultItems.length - 1);
      else this.setSearchActive(this.searchActiveIndex - 1);
    } else if (event.key === 'Enter') {
      if (!this.searchResultItems.length) return;
      event.preventDefault();
      const index = this.searchActiveIndex < 0 ? 0 : this.searchActiveIndex;
      this.selectSearchResult(this.searchResultItems[index]);
    }
  }

  onSearchResultsClick(event) {
    const suggestion = event.target.closest?.('[data-search-suggestion]');
    if (suggestion) {
      this.dom.searchInput.value = suggestion.dataset.searchSuggestion;
      this.dom.searchInput.focus();
      this.renderSearchResults(this.dom.searchInput.value);
      return;
    }
    const item = event.target.closest?.('.search-result');
    if (item) {
      const index = Number(item.dataset.index);
      this.selectSearchResult(this.searchResultItems[index]);
    }
  }

  selectSearchResult(result) {
    if (!result) return;
    this.dom.searchDialog.close();
    if (result.kind === 'issue') {
      this.openIssue(result.refId);
    } else if (result.kind === 'guide') {
      this.openGuideInInspector(result.refId);
    } else {
      this.selectPart(result.refId, { source: 'search', focus: true });
    }
  }

  /* ---------------------------------------------------------------- */
  /* Dialogs                                                           */
  /* ---------------------------------------------------------------- */

  openAbout() {
    const dialog = this.dom.aboutDialog;
    if (!dialog.open) dialog.showModal();
  }

  populateAbout() {
    const sourceItems = this.repo.sources
      .map(
        (source) => `
        <li class="about-source">
          <a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">
            <span>${escapeHtml(source.title)}</span>
            ${icon('arrow-up-right', 'icon icon-xs')}
          </a>
          <span>${escapeHtml(source.publisher)} · accessed ${escapeHtml(formatDate(source.accessed))}</span>
        </li>`
      )
      .join('');

    this.dom.aboutContent.innerHTML = `
      <p class="about-lead">VeloLab is an independent, static workshop companion: a 3D modern road bike you can take apart, a fuzzy symptom search, and a small library of original repair diagrams built from manufacturer documentation.</p>

      <div class="about-grid">
        <section class="about-card">
          <span class="about-icon">${icon('cube')}</span>
          <h3>The 3D bike</h3>
          <p>An original procedural model built in code with Three.js — frame, fork, cockpit, wheels, hydraulic brakes and a 12-speed electronic drivetrain. It is a representative visualization, not a CAD-exact service model, and geometry should never be used to derive torque values, bearing sizes or replacement-part fit.</p>
          <p>Reference groupset for written content: Shimano 105 Di2 (R7100-series drivetrain, R7170 hydraulic controls and calipers where stated). VeloLab is not affiliated with, endorsed by or sponsored by Shimano, Park Tool or any bicycle manufacturer. Product names are used only to identify compatibility.</p>
        </section>
        <section class="about-card">
          <span class="about-icon">${icon('book')}</span>
          <h3>Repair content</h3>
          <p>Diagrams are original SVGs drawn for this project. Procedures are written from the manufacturer and educator sources below; they are not copied illustrations. Every guide states its applicability and last-reviewed date. Torque values are deliberately left to the frame, fork or component maker's documentation where a universal number would be unsafe.</p>
          <p>This is an MVP library: ${this.repo.guides.length} illustrated guides and ${this.repo.issues.length} symptom checks, with more component families to be added over time.</p>
        </section>
        <section class="about-card">
          <span class="about-icon">${icon('check')}</span>
          <h3>How diagnosis works</h3>
          <p>Search runs entirely in your browser using MiniSearch over a local content bundle. Typo tolerance and a reviewed synonym list handle phrases like “brakes squeeling” or “rear mech”. Guided checks only narrow authored causes; they never claim certainty, assign invented probabilities or use an AI service.</p>
        </section>
        <section class="about-card">
          <span class="about-icon">${icon('warning')}</span>
          <h3>Safety &amp; privacy</h3>
          <p>Brakes, steering, wheels and carbon structures are safety-critical. If you are unsure, hear creaking, find damage or cannot achieve the specified torque, stop riding and consult a qualified mechanic. No accounts, analytics, cookies or API keys are used; no third-party network requests are made until you choose to open a source link.</p>
        </section>
      </div>

      <section class="about-sources" aria-label="Sources">
        <div class="section-heading">
          <span class="section-kicker">${icon('link')} Research trail</span>
          <h3>Sources used across the library</h3>
        </div>
        <ol class="about-source-list">${sourceItems}</ol>
        <p class="about-footnote">Always check the latest revision of a manufacturer document, since service procedures and specifications can change. Source pages were accessed on the dates shown.</p>
      </section>

      <footer class="about-foot">VeloLab MVP · Last content review ${escapeHtml(formatDate(this.repo.guides[0].lastReviewed))} · Built with vanilla JavaScript, Three.js, MiniSearch and original SVG.</footer>`;
  }

  openFigure(button) {
    const { figureSrc, figureTitle, figureCaption, figureAlt } = button.dataset;
    if (!figureSrc) return;
    const d = this.dom;
    d.figureTitle.textContent = figureTitle || 'Repair diagram';
    d.figureCaption.textContent = figureCaption || '';
    d.figureImg.src = figureSrc;
    d.figureImg.alt = figureAlt || figureTitle || 'Enlarged repair diagram';
    if (!d.figureDialog.open) d.figureDialog.showModal();
  }

  showToast(message) {
    const toast = this.dom.toast;
    toast.textContent = message;
    toast.classList.add('is-visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2600);
  }

  /* ---------------------------------------------------------------- */
  /* Event delegation                                                  */
  /* ---------------------------------------------------------------- */

  onDocumentClick(event) {
    const target = event.target.closest?.(
      '[data-select-tree], [data-select-part], [data-open-guide], [data-open-guide-inspector], [data-library-overview], [data-open-issue], [data-tab], [data-answer-question], [data-change-answer], [data-reset-diagnosis], [data-close-issue], [data-guide-back], [data-figure-src], [data-open-about], [data-open-search], [data-focus-selected], [data-toggle-isolate], [data-view-explore]'
    );
    if (!target) return;

    if (target.matches('[data-select-tree]')) {
      this.selectPart(target.dataset.selectTree, { source: 'tree', focus: false });
      return;
    }
    if (target.matches('[data-select-part]')) {
      this.selectPart(target.dataset.selectPart, {
        source: 'inspector',
        focus: target.dataset.focusPart === 'true',
      });
      return;
    }
    if (target.matches('[data-open-guide-inspector]')) {
      this.openGuideInInspector(target.dataset.openGuideInspector, { keepIssue: false });
      return;
    }
    if (target.matches('[data-open-guide]')) {
      const id = target.dataset.openGuide;
      if (this.store.get().view === 'library') {
        this.openLibraryGuide(id);
      } else {
        this.openGuideInInspector(id, {
          keepIssue: Boolean(this.store.get().activeIssueId),
          partId: target.dataset.guidePart || undefined,
        });
      }
      return;
    }
    if (target.matches('[data-library-overview]')) {
      this.libraryOverview();
      return;
    }
    if (target.matches('[data-open-issue]')) {
      this.openIssue(target.dataset.openIssue);
      return;
    }
    if (target.matches('[data-tab]')) {
      this.store.set({ inspectorTab: target.dataset.tab });
      this.scrollInspectorTop();
      return;
    }
    if (target.matches('[data-answer-question]')) {
      this.answerQuestion(target.dataset.answerQuestion, target.dataset.answerValue);
      return;
    }
    if (target.matches('[data-change-answer]')) {
      this.changeAnswer(target.dataset.changeAnswer);
      return;
    }
    if (target.matches('[data-reset-diagnosis]')) {
      this.resetDiagnosis();
      return;
    }
    if (target.matches('[data-close-issue]')) {
      this.closeIssue();
      return;
    }
    if (target.matches('[data-guide-back]')) {
      this.guideBack();
      return;
    }
    if (target.matches('[data-figure-src]')) {
      this.openFigure(target);
      return;
    }
    if (target.matches('[data-open-about]')) {
      this.openAbout();
      return;
    }
    if (target.matches('[data-open-search]')) {
      this.openSearch();
      return;
    }
    if (target.matches('[data-focus-selected]')) {
      this.focusSelectedPart();
      return;
    }
    if (target.matches('[data-toggle-isolate]')) {
      this.toggleIsolate();
      return;
    }
    if (target.matches('[data-view-explore]')) {
      this.setView('explore');
    }
  }

  onGlobalKeydown(event) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (this.dom.searchDialog.open) {
        this.dom.searchInput.focus();
      } else {
        this.openSearch();
      }
      return;
    }

    const tab = event.target.closest?.('.tabs [role="tab"]');
    if (tab && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
      const tabs = [...tab.closest('.tabs').querySelectorAll('[role="tab"]')];
      const current = tabs.indexOf(tab);
      let next = current;
      if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      event.preventDefault();
      tabs[next].focus();
      tabs[next].click();
      return;
    }

    if (event.key === 'Escape') {
      const state = this.store.get();
      const anyDialogOpen =
        this.dom.searchDialog.open || this.dom.aboutDialog.open || this.dom.figureDialog.open;
      if (anyDialogOpen) return;
      if (state.railOpen) this.store.set({ railOpen: false });
      else if (state.mobileSheetOpen) this.store.set({ mobileSheetOpen: false });
    }
  }
}
