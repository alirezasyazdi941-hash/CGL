import { appStore } from './core-appState.js';
import { NAV_SECTIONS, tr } from './core-i18n.js';
import { buildManualComposition } from './engines-composition.js';
import { exportPredictionsToCsv } from './engines-modelAdapter.js';
import { invertRelationExpression } from './engines-relations.js';
import { buildScientificReport, exportDatasetJsonl, exportExperimentCsv, exportReportHtml, exportReportMarkdown, } from './engines-reporting.js';
const tryEnterImmersiveXr = async () => {
    try {
        return await (await import('./xr-bootstrap.js')).tryEnterImmersiveXr();
    }
    catch (err) {
        return { ok: false, message: 'XR libraries could not be loaded (network/CDN).' };
    }
};
import { handleChartExportAction } from './ui-chartsPanel.js';
import { downloadTextFile, escHtml, tPair } from './ui-helpers.js';
import { renderPrimarySection } from './ui-sectionsPrimary.js';
import { renderSecondarySection } from './ui-sectionsSecondary.js';
const TOPBAR_SHORTCUTS = [
    'overview',
    'generator',
    'benchmarks',
    'model_evaluation',
    'visualization',
    'experiments',
    'documentation',
];
const PRIMARY_SET = new Set([
    'overview',
    'foundations',
    'generator',
    'systematicity',
    'attribute_binding',
    'relations',
    'structure',
    'benchmarks',
    'split_integrity',
    'model_evaluation',
]);
export function mountVoidCinemaShell() {
    const root = document.getElementById('cgl-app');
    if (!root)
        return;
    const render = (state) => {
        const lang = state.lang;
        const exp = appStore.getActiveExperiment();
        const isOverview = state.section === 'overview';
        root.className = state.cinemaMode ? 'cinema-mode' : '';
        // Group 20 nav items by groupEn / groupFa in order
        const groups = [];
        for (const item of NAV_SECTIONS) {
            const gTitle = lang === 'fa' ? item.groupFa : item.groupEn;
            let grp = groups.find((g) => g.title === gTitle);
            if (!grp) {
                grp = { title: gTitle, items: [] };
                groups.push(grp);
            }
            grp.items.push(item);
        }
        const activeStageHtml = PRIMARY_SET.has(state.section)
            ? renderPrimarySection(state)
            : renderSecondarySection(state);
        root.innerHTML = `
      <header class="cgl-topbar">
        <div style="display:flex;align-items:center;gap:12px">
          <button type="button" class="cgl-mobile-menu-btn" data-action="toggle-mobile-menu">${escHtml(tr(lang, 'menu'))}</button>
          <button type="button" class="cgl-brand" data-action="go-section" data-section="overview">
            <span class="mono" style="color:var(--void-ice)">CGL</span>
            <span class="void-muted mono" style="font-size:0.72rem;letter-spacing:0.12em">NO.02</span>
          </button>
        </div>

        <nav class="cgl-topbar-nav" aria-label="Primary modules">
          ${TOPBAR_SHORTCUTS.map((id) => {
            const def = NAV_SECTIONS.find((n) => n.id === id);
            return `<button type="button" class="cgl-nav-link${state.section === id ? ' active' : ''}" data-action="go-section" data-section="${id}">${escHtml(lang === 'fa' ? def.labelFa : def.labelEn)}</button>`;
        }).join('')}
        </nav>

        <button type="button" class="cgl-primary-cta" data-action="quick-experiment">${escHtml(tr(lang, 'quickExperiment'))}</button>
      </header>

      <div class="cgl-subbar">
        <div class="cgl-subbar-meta">
          <span>${escHtml(tr(lang, 'activeExperiment'))}: <strong>${escHtml(exp ? exp.name : tPair(lang, 'None', 'ندارد'))}</strong></span>
          <span>·</span>
          <span class="mono">${escHtml(tr(lang, 'datasetHash'))}: <strong>${escHtml(exp?.datasetHash ?? '—')}</strong></span>
          <span>·</span>
          <span class="mono">${escHtml(tr(lang, 'seedLabel'))}: <strong>${exp ? exp.randomSeed : '—'}</strong></span>
          <span>·</span>
          <span class="mono">${escHtml(tr(lang, 'leakageStatus'))}: <strong>${escHtml(exp?.dataset?.integrity.leakageRisk ?? '—')}</strong></span>
        </div>

        <div class="cgl-subbar-actions">
          <div class="void-segmented" role="group" aria-label="Interface language">
            <button type="button" class="${lang === 'en' ? 'active' : ''}" data-action="set-lang" data-lang="en">EN</button>
            <button type="button" class="${lang === 'fa' ? 'active' : ''}" data-action="set-lang" data-lang="fa">فارسی</button>
          </div>
          <button type="button" class="void-btn void-btn-sm" data-action="enter-cinema">${escHtml(tr(lang, 'spatialMode'))}</button>
          <button type="button" class="void-btn void-btn-sm" data-action="enter-xr">${escHtml(tr(lang, 'enterXr'))}</button>
        </div>
      </div>

      <div class="cgl-shell-body">
        <aside class="cgl-rail${state.mobileMenuOpen ? ' mobile-open' : ''}" aria-label="Laboratory Navigation">
          ${groups
            .map((g) => `<div class="cgl-rail-group">
                <h2 class="cgl-rail-group-title">${escHtml(g.title)}</h2>
                ${g.items
            .map((it) => `<button type="button" class="cgl-rail-item${state.section === it.id ? ' active' : ''}" data-action="go-section" data-section="${it.id}">
                      <span class="cgl-rail-num">${it.num}</span>
                      <span>${escHtml(lang === 'fa' ? it.labelFa : it.labelEn)}</span>
                    </button>`)
            .join('')}
              </div>`)
            .join('')}
        </aside>

        <main class="cgl-stage${isOverview ? ' overview-stage' : ''}">
          <div class="cgl-container">
            ${state.statusMessage
            ? `<div class="void-notice ${state.statusTone === 'info' ? '' : state.statusTone}" style="display:flex;justify-content:space-between;align-items:center;gap:12px">
                    <span>${escHtml(state.statusMessage)}</span>
                    <button type="button" class="void-btn void-btn-sm" data-action="dismiss-status">×</button>
                  </div>`
            : ''}
            ${activeStageHtml}
          </div>
        </main>
      </div>

      <div class="cgl-cinema-hud">
        <span class="mono" style="font-size:0.78rem;color:var(--void-ice)">VOID CINEMA · 3D TOPOLOGY</span>
        <button type="button" class="void-btn void-btn-sm primary" data-action="exit-cinema">${escHtml(tr(lang, 'returnLab'))}</button>
        <button type="button" class="void-btn void-btn-sm" data-action="enter-xr">${escHtml(tr(lang, 'enterXr'))}</button>
      </div>
    `;
    };
    // Event delegation for clicks
    root.addEventListener('click', (ev) => {
        const target = ev.target?.closest('[data-action]');
        if (!target)
            return;
        const action = target.dataset.action;
        const state = appStore.getState();
        const exp = appStore.getActiveExperiment();
        switch (action) {
            case 'go-section': {
                const sec = target.dataset.section;
                if (sec)
                    appStore.setSection(sec);
                break;
            }
            case 'set-lang': {
                const l = target.dataset.lang;
                if (l)
                    void appStore.setLanguage(l);
                break;
            }
            case 'toggle-mobile-menu': {
                appStore.toggleMobileMenu();
                break;
            }
            case 'dismiss-status': {
                appStore.clearStatus();
                break;
            }
            case 'quick-experiment': {
                void appStore.runQuickExperiment();
                break;
            }
            case 'enter-cinema': {
                appStore.setCinemaMode(true);
                break;
            }
            case 'exit-cinema': {
                appStore.setCinemaMode(false);
                break;
            }
            case 'enter-xr': {
                void tryEnterImmersiveXr().then((res) => {
                    appStore.setStatus(res.message, res.ok ? 'ok' : 'warn');
                });
                break;
            }
            case 'generate-benchmark': {
                const bid = target.dataset.benchmark;
                if (bid)
                    void appStore.generateBenchmarkForActive(bid);
                break;
            }
            case 'run-demo-profile': {
                const prof = target.dataset.profile;
                if (prof)
                    void appStore.runDemonstrationProfileOnActive(prof);
                break;
            }
            case 'download-pred-template': {
                if (!exp?.dataset) {
                    appStore.setStatus(tPair(state.lang, 'Generate a dataset first to export a sample-aligned CSV template.', 'ابتدا مجموعه‌داده را تولید کنید.'), 'warn');
                    break;
                }
                const all = [...exp.dataset.train, ...exp.dataset.test];
                const csv = exportPredictionsToCsv(all, []);
                downloadTextFile('cgl_predictions_template.csv', csv, 'text/csv;charset=utf-8');
                break;
            }
            case 'export-chart-svg':
            case 'export-chart-png':
            case 'export-chart-csv': {
                const kind = target.dataset.kind ?? state.activeChartKind;
                void handleChartExportAction(action, kind, state);
                break;
            }
            case 'select-exp': {
                const id = target.dataset.id;
                if (id)
                    void appStore.selectExperiment(id);
                break;
            }
            case 'dup-exp': {
                const id = target.dataset.id;
                if (id)
                    void appStore.duplicateExperiment(id);
                break;
            }
            case 'req-del-exp': {
                const id = target.dataset.id ?? null;
                appStore.requestDeleteExperiment(id);
                break;
            }
            case 'cancel-del-exp': {
                appStore.requestDeleteExperiment(null);
                break;
            }
            case 'confirm-del-exp': {
                const id = target.dataset.id;
                if (id)
                    void appStore.confirmDeleteExperiment(id);
                break;
            }
            case 'export-backup': {
                void appStore.exportBackup().then((json) => {
                    downloadTextFile(`cgl_backup_${Date.now()}.json`, json, 'application/json');
                });
                break;
            }
            case 'verify-bundle': {
                void appStore.verifyActiveBundle();
                break;
            }
            case 'download-bundle': {
                if (state.lastBundle) {
                    downloadTextFile(`cgl_bundle_${state.lastBundle.experiment.id}.json`, JSON.stringify(state.lastBundle, null, 2), 'application/json');
                }
                break;
            }
            case 'export-report-md': {
                if (exp && state.lastBundle) {
                    const doc = buildScientificReport({ experiment: exp, bundle: state.lastBundle, lang: state.lang });
                    downloadTextFile(`cgl_report_${exp.id}.md`, exportReportMarkdown(doc), 'text/markdown;charset=utf-8');
                }
                break;
            }
            case 'export-report-html': {
                if (exp && state.lastBundle) {
                    const doc = buildScientificReport({ experiment: exp, bundle: state.lastBundle, lang: state.lang });
                    downloadTextFile(`cgl_report_${exp.id}.html`, exportReportHtml(doc, state.lang), 'text/html;charset=utf-8');
                }
                break;
            }
            case 'export-report-json': {
                if (exp) {
                    downloadTextFile(`cgl_experiment_${exp.id}.json`, JSON.stringify(exp, null, 2), 'application/json');
                }
                break;
            }
            case 'export-report-csv': {
                if (exp) {
                    downloadTextFile(`cgl_experiment_${exp.id}.csv`, exportExperimentCsv(exp), 'text/csv;charset=utf-8');
                }
                break;
            }
            case 'export-report-jsonl': {
                if (exp) {
                    downloadTextFile(`cgl_dataset_${exp.id}.jsonl`, exportDatasetJsonl(exp), 'application/x-ndjson');
                }
                break;
            }
            case 'run-qa-suite': {
                void appStore.runVerificationSuite();
                break;
            }
        }
    });
    // Change events for selects and file inputs
    root.addEventListener('change', (ev) => {
        const target = ev.target;
        if (!target)
            return;
        const action = target.dataset.action;
        if (action === 'select-chart-kind') {
            appStore.setChartKind(target.value);
        }
        else if (action === 'filter-chart-depth') {
            appStore.setMaxDepthFilter(Number(target.value) || 6);
        }
        else if (action === 'select-focus-sample') {
            appStore.setFocusSample(target.value);
        }
        else if (action === 'filter-error-category') {
            const cat = target.value;
            const rows = root.querySelectorAll('#cgl-errors-table tbody tr');
            rows.forEach((trEl) => {
                trEl.style.display = cat === 'all' || trEl.dataset.errorCat === cat ? '' : 'none';
            });
        }
        else if (action === 'upload-predictions-file' && target instanceof HTMLInputElement && target.files?.[0]) {
            const file = target.files[0];
            void file.text().then((txt) => {
                const ta = root.querySelector('form[data-form="import-predictions"] textarea[name="text"]');
                if (ta)
                    ta.value = txt;
                appStore.setStatus(`Loaded file "${file.name}" (${txt.length} chars). Click Evaluate Imported Predictions.`, 'info');
            });
        }
        else if (action === 'restore-backup-file' && target instanceof HTMLInputElement && target.files?.[0]) {
            void target.files[0].text().then((txt) => appStore.restoreBackup(txt));
        }
    });
    // Form submissions
    root.addEventListener('submit', (ev) => {
        const form = ev.target?.closest('form[data-form]');
        if (!form)
            return;
        ev.preventDefault();
        const formName = form.dataset.form;
        const fd = new FormData(form);
        switch (formName) {
            case 'manual-composition': {
                const sample = buildManualComposition({
                    type: fd.get('type') || 'simple',
                    attribute1: String(fd.get('attribute1') ?? 'Red'),
                    attribute2: String(fd.get('attribute2') ?? 'Blue'),
                    object1: String(fd.get('object1') ?? 'Car'),
                    object2: String(fd.get('object2') ?? 'Bicycle'),
                    relation: String(fd.get('relation') ?? 'above'),
                    operator: String(fd.get('operator') ?? 'AND'),
                    condition: String(fd.get('condition') ?? 'IF_VALID'),
                    depth: Number(fd.get('depth') ?? 3),
                    seed: appStore.getActiveExperiment()?.randomSeed ?? 42,
                });
                void appStore.addManualSampleToActive(sample);
                break;
            }
            case 'batch-composition': {
                const types = fd.getAll('types').map(String);
                void appStore.addGeneratedBatchToActive({
                    count: Math.max(4, Math.min(400, Number(fd.get('count') ?? 60))),
                    seed: Number(fd.get('seed') ?? 2026),
                    minDepth: Number(fd.get('minDepth') ?? 1),
                    maxDepth: Number(fd.get('maxDepth') ?? 5),
                    types,
                    strategy: fd.get('strategy') || 'composition',
                    scenario: fd.get('scenario') || 'novel_combination',
                    replace: fd.get('replace') !== null,
                });
                break;
            }
            case 'binding-lab': {
                void appStore.buildAttributeBindingExperiment(Number(fd.get('seed') ?? 2026), fd.get('includeMulti') !== null);
                break;
            }
            case 'relation-lab': {
                void appStore.buildRelationalExperiment(Number(fd.get('seed') ?? 2026), Number(fd.get('count') ?? 40), fd.get('reversals') !== null, fd.get('multiHop') !== null);
                break;
            }
            case 'invert-relation': {
                const res = invertRelationExpression(String(fd.get('entityA') ?? 'Alpha'), String(fd.get('relation') ?? 'above'), String(fd.get('entityB') ?? 'Beta'));
                const out = document.getElementById('cgl-inversion-output');
                if (out) {
                    out.textContent = `${String(fd.get('entityA'))} ${String(fd.get('relation'))} ${String(fd.get('entityB'))}  <=>  ${res.expression}  [${res.groundTruth}]`;
                }
                break;
            }
            case 'resplit-dataset': {
                void appStore.resplitActiveDataset(fd.get('strategy') || 'composition', fd.get('scenario') || 'novel_combination', Number(fd.get('seed') ?? 2026));
                break;
            }
            case 'import-visual-manifest': {
                void appStore.importExternalVisualManifest(String(fd.get('manifest') ?? ''));
                break;
            }
            case 'import-predictions': {
                void appStore.importPredictionsTextOnActive({
                    text: String(fd.get('text') ?? ''),
                    modelName: String(fd.get('modelName') ?? 'External Model'),
                    architecture: String(fd.get('architecture') ?? 'External'),
                    version: String(fd.get('version') ?? '1.0'),
                });
                break;
            }
            case 'local-adapter': {
                void appStore.runLocalAdapterOnActive({
                    modelName: String(fd.get('modelName') ?? 'Local-JS'),
                    architecture: String(fd.get('architecture') ?? 'JS Rule'),
                    codeBody: String(fd.get('codeBody') ?? 'return sample.groundTruth;'),
                    runs: Number(fd.get('runs') ?? 1),
                });
                break;
            }
            case 'http-endpoint': {
                void appStore.importExternalEndpointOnActive({
                    endpointUrl: String(fd.get('endpointUrl') ?? ''),
                    modelName: String(fd.get('modelName') ?? 'HTTP-Model'),
                    architecture: 'HTTP Endpoint',
                });
                break;
            }
            case 'create-experiment': {
                void appStore.createExperiment({
                    name: String(fd.get('name') ?? 'New Experiment'),
                    researchQuestion: String(fd.get('researchQuestion') ?? ''),
                    hypothesis: String(fd.get('hypothesis') ?? ''),
                    benchmarkId: fd.get('benchmarkId') || 'benchmark_a_synthetic',
                    size: Number(fd.get('size') ?? 60),
                    seed: Number(fd.get('seed') ?? 2026),
                    maxDepth: 5,
                    strategy: 'composition',
                    scenario: 'novel_combination',
                    generateImmediately: true,
                });
                break;
            }
        }
    });
    // Hover inspection on SVG chart elements with data-tip
    root.addEventListener('pointermove', (ev) => {
        const tipEl = ev.target?.closest('[data-tip]');
        if (!tipEl)
            return;
        const frame = tipEl.closest('.void-chart-frame');
        const readout = frame?.querySelector('[data-role="chart-hover-readout"]');
        if (readout) {
            readout.textContent = tipEl.getAttribute('data-tip') ?? '';
        }
    });
    appStore.subscribe(render);
    render(appStore.getState());
}
