import { appStore } from './core-appState.js';
import { ACADEMIC_REFERENCES, getDocumentationModules } from './core-docsAndRefs.js';
import { tr } from './core-i18n.js';
import { compareModels } from './engines-comparison.js';
import { ERROR_CATEGORY_LABELS, summarizeErrors } from './engines-errorAnalysis.js';
import { buildScientificReport } from './engines-reporting.js';
import { generateSingleModelStatisticalReport } from './engines-statistics.js';
import { renderChartWidget } from './ui-chartsPanel.js';
import { escHtml, num, pct, renderMetricStrip, renderNotice, tPair } from './ui-helpers.js';
const LIFECYCLE_STEPS = [
    { id: '01_create', en: '01 Create', fa: '۰۱ ایجاد' },
    { id: '02_benchmark', en: '02 Benchmark', fa: '۰۲ بنچمارک' },
    { id: '03_components', en: '03 Primitives', fa: '۰۳ اجزای پایه' },
    { id: '04_rules', en: '04 Rules', fa: '۰۴ قواعد' },
    { id: '05_dataset', en: '05 Dataset', fa: '۰۵ مجموعه‌داده' },
    { id: '06_splits', en: '06 Split Audit', fa: '۰۶ کنترل نشت' },
    { id: '07_predictions', en: '07 Predictions', fa: '۰۷ پیش‌بینی' },
    { id: '08_evaluation', en: '08 Evaluation', fa: '۰۸ ارزیابی' },
    { id: '09_statistics', en: '09 Statistics', fa: '۰۹ آمار' },
    { id: '10_errors', en: '10 Errors', fa: '۱۰ خطاها' },
    { id: '11_compare', en: '11 Compare', fa: '۱۱ مقایسه' },
    { id: '12_report', en: '12 Report', fa: '۱۲ گزارش' },
];
export function renderSecondarySection(state) {
    const exp = appStore.getActiveExperiment();
    const lang = state.lang;
    const ev0 = exp?.evaluations[0] ?? null;
    switch (state.section) {
        case 'statistics': {
            if (!ev0) {
                return `
          <p class="void-kicker">11 · ${tPair(lang, 'INFERENTIAL RIGOR', 'استنباط آماری')}</p>
          <h1 class="void-title">${tPair(lang, 'Statistical Analysis', 'تحلیل آماری')}</h1>
          ${renderNotice(tr(lang, 'noEvalBanner'), 'warn')}
        `;
            }
            const stat = generateSingleModelStatisticalReport(ev0, 0.05, 1000);
            return `
        <p class="void-kicker">11 · ${tPair(lang, 'BOOTSTRAP, MCNEMAR & EFFECT SIZE', 'بوت‌استرپ، مک‌نمار و اندازه اثر')}</p>
        <h1 class="void-title">${tPair(lang, 'Statistical Analysis', 'تحلیل آماری')}</h1>
        <p class="void-lead">${tPair(lang, 'Non-parametric percentile bootstrap confidence intervals (B=1000, deterministic seed), assumption checks, and Cohen’s h effect size.', 'محاسبه بازه اطمینان بوت‌استرپ ناپارامتری با بذر قطعی، بررسی پیش‌فرض‌های آماری و اندازه اثر کوهن h.')}</p>

        ${ev0.isDemonstration ? renderNotice(tr(lang, 'demoBanner'), 'warn') : ''}
        ${renderMetricStrip([
                { label: tPair(lang, 'Point Accuracy', 'دقت نقطه‌ای'), value: pct(stat.bootstrapCI.estimate) },
                { label: tPair(lang, '95% Bootstrap CI', 'بازه اطمینان ۹۵٪'), value: `[${pct(stat.bootstrapCI.lower)}, ${pct(stat.bootstrapCI.upper)}]` },
                { label: tPair(lang, 'Standard Error', 'خطای استاندارد'), value: num(stat.bootstrapCI.standardError, 4) },
                { label: tPair(lang, 'Cohen’s h vs 0.5', 'اندازه اثر کوهن h'), value: num(stat.cohensH, 3) },
                { label: tPair(lang, 'Sample Size (N)', 'حجم نمونه'), value: String(stat.sampleSize), note: `alpha = ${stat.alpha}` },
            ])}

        <div class="void-grid-2">
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Protocol Specification', 'مشخصات پروتکل استنباطی')}</h2>
            <p class="void-muted"><strong>${tPair(lang, 'Unit of Analysis:', 'واحد تحلیل:')}</strong> ${escHtml(stat.unitOfAnalysis)}</p>
            <p class="void-muted"><strong>${tPair(lang, 'Null Hypothesis (H0):', 'فرض صفر:')}</strong> ${escHtml(stat.nullHypothesis)}</p>
            <p class="void-muted"><strong>${tPair(lang, 'Resampling:', 'نمونه‌گیری مجدد:')}</strong> ${escHtml(stat.samplingMethod)}</p>
            <p class="void-muted"><strong>${tPair(lang, 'Practical Significance:', 'معناداری عملی:')}</strong> ${escHtml(stat.practicalSignificanceNote)}</p>
          </div>
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Assumption Checks', 'بررسی پیش‌فرض‌ها')}</h2>
            ${stat.assumptionNotes.map((n) => renderNotice(n, stat.assumptionsSatisfied ? 'ok' : 'warn')).join('')}
            ${ev0.multiRunVariance
                ? renderNotice(`Multi-Run Variance (K=${ev0.multiRunVariance.runs}): mean=${pct(ev0.multiRunVariance.meanAccuracy)}, sd=${num(ev0.multiRunVariance.stdDev, 4)}, range=[${pct(ev0.multiRunVariance.minAccuracy)}, ${pct(ev0.multiRunVariance.maxAccuracy)}]`, 'info')
                : ''}
          </div>
        </div>

        ${renderChartWidget(state, { kind: 'confidence_interval' })}
      `;
        }
        case 'errors': {
            if (!ev0) {
                return `
          <p class="void-kicker">12 · ${tPair(lang, 'TAXONOMIC ERROR DIAGNOSIS', 'تحلیل ریشه‌ای خطاها')}</p>
          <h1 class="void-title">${tPair(lang, 'Error Investigation', 'بررسی خطاها')}</h1>
          ${renderNotice(tr(lang, 'noEvalBanner'), 'warn')}
        `;
            }
            const summary = summarizeErrors(ev0.errors);
            return `
        <p class="void-kicker">12 · ${tPair(lang, '10-CATEGORY DIAGNOSTIC TAXONOMY', 'رده‌بندی ۱۰ گانه خطاهای ترکیبی')}</p>
        <h1 class="void-title">${tPair(lang, 'Error Investigation', 'بررسی خطاها')}</h1>
        <p class="void-lead">${tPair(lang, 'Classify every failure into object recognition, attribute binding, relation, structural, compositional, logical, parsing, ambiguity, missing, or invalid outputs.', 'دسته‌بندی تمام خطاها در ۱۰ رده علمی همراه با مستندسازی ورودی، پاسخ مرجع، خروجی مدل و دلیل تشخیص.')}</p>

        ${renderMetricStrip([
                { label: tPair(lang, 'Total Errors', 'مجموع خطاها'), value: String(summary.totalErrors) },
                ...summary.byCategory.slice(0, 4).map((b) => ({
                    label: lang === 'fa' ? ERROR_CATEGORY_LABELS[b.category].fa : ERROR_CATEGORY_LABELS[b.category].en,
                    value: String(b.count),
                    note: pct(b.ratio),
                })),
            ])}

        ${renderChartWidget(state, { kind: 'error_distribution' })}

        <div class="void-field" style="max-width:300px;margin-top:20px">
          <label class="void-label">${tPair(lang, 'Filter Error Category', 'فیلتر دسته خطا')}</label>
          <select class="void-select" data-action="filter-error-category">
            <option value="all">${tPair(lang, 'All Error Categories', 'همه دسته‌های خطا')}</option>
            ${Object.keys(ERROR_CATEGORY_LABELS)
                .map((cat) => `<option value="${cat}">${escHtml(lang === 'fa' ? ERROR_CATEGORY_LABELS[cat].fa : ERROR_CATEGORY_LABELS[cat].en)}</option>`)
                .join('')}
          </select>
        </div>

        <div class="void-table-wrap">
          <table class="void-table" id="cgl-errors-table">
            <thead>
              <tr>
                <th>Sample ID</th>
                <th>Category</th>
                <th>Depth</th>
                <th>Expression</th>
                <th>Ground Truth</th>
                <th>Predicted</th>
                <th>Diagnostic Rationale</th>
              </tr>
            </thead>
            <tbody>
              ${ev0.errors
                .slice(0, 80)
                .map((err) => `<tr data-error-cat="${escHtml(err.category)}">
                    <td class="mono">${escHtml(err.sampleId)}</td>
                    <td class="mono">${escHtml(lang === 'fa' ? ERROR_CATEGORY_LABELS[err.category].fa : ERROR_CATEGORY_LABELS[err.category].en)}</td>
                    <td class="mono">L${err.depth}</td>
                    <td>${escHtml(err.expression)}</td>
                    <td class="mono">${escHtml(err.groundTruth)}</td>
                    <td class="mono">${escHtml(err.predicted || '—')}</td>
                    <td class="void-muted">${escHtml(err.rationale)}</td>
                  </tr>`)
                .join('')}
            </tbody>
          </table>
        </div>
      `;
        }
        case 'comparison': {
            const runs = exp?.evaluations ?? [];
            const cmp = compareModels(runs, 0.05);
            return `
        <p class="void-kicker">13 · ${tPair(lang, 'PAIRED TESTING & HOLM-BONFERRONI', 'آزمون‌های جفتی و تصحیح هولم-بونفرونی')}</p>
        <h1 class="void-title">${tPair(lang, 'Model Comparison', 'مقایسه مدل‌ها')}</h1>
        <p class="void-lead">${tPair(lang, 'Compare multiple models strictly under identical dataset hashes using McNemar, Paired Bootstrap, Permutation tests, Cohen’s h, and Holm-Bonferroni correction.', 'مقایسه مدل‌ها تنها تحت هش مجموعه‌داده یکسان با آزمون‌های مک‌نمار، بوت‌استرپ جفتی، جایگشتی، اندازه اثر کوهن h و تصحیح هولم-بونفرونی.')}</p>

        ${renderNotice(cmp.epistemicNote, 'info')}

        ${runs.length < 2
                ? `${renderNotice(tPair(lang, 'Evaluate at least two models on the active dataset (in Model Evaluation or via Quick Experiment) to run paired comparison.', 'برای مقایسه جفتی، حداقل دو مدل را روی مجموعه‌داده فعال ارزیابی کنید.'), 'warn')}
               <button type="button" class="void-btn primary" data-action="go-section" data-section="model_evaluation">${tPair(lang, 'Go to Model Evaluation', 'رفتن به بخش ارزیابی مدل‌ها')}</button>`
                : `<div class="void-table-wrap" style="margin-bottom:24px">
                <table class="void-table">
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Architecture</th>
                      <th>Status</th>
                      <th>Seen Acc</th>
                      <th>Unseen Acc</th>
                      <th>Gap</th>
                      <th>Macro F1</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${runs
                    .map((r) => `<tr>
                          <td><strong>${escHtml(r.model.name)}</strong></td>
                          <td class="void-muted">${escHtml(r.model.architecture)}</td>
                          <td class="mono">${r.isDemonstration ? 'DEMONSTRATION' : 'EMPIRICAL'}</td>
                          <td data-num>${pct(r.seenAccuracy)}</td>
                          <td data-num>${pct(r.unseenAccuracy)}</td>
                          <td data-num>${pct(r.generalizationGap)}</td>
                          <td data-num>${pct(r.metrics.macroF1)}</td>
                        </tr>`)
                    .join('')}
                  </tbody>
                </table>
              </div>

              <h2 class="void-section-title">${tPair(lang, 'Pairwise Hypothesis Tests & Holm-Bonferroni Correction', 'آزمون‌های فرضیه جفتی و تصحیح هولم-بونفرونی')}</h2>
              <div class="void-table-wrap">
                <table class="void-table">
                  <thead>
                    <tr>
                      <th>Pair</th>
                      <th>Delta Acc</th>
                      <th>Cohen’s h</th>
                      <th>McNemar p</th>
                      <th>Bootstrap p</th>
                      <th>Permutation p</th>
                      <th>Holm Adj. p</th>
                      <th>Significant</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${cmp.comparisons
                    .map((c) => {
                    const holm = cmp.holmCorrection.find((h) => h.comparisonId === c.id);
                    return `<tr>
                          <td>${escHtml(c.modelAName)} vs ${escHtml(c.modelBName)}</td>
                          <td data-num>${pct(c.deltaAccuracy)}</td>
                          <td data-num>${num(c.cohensH, 3)}</td>
                          <td data-num>${c.mcnemar.applicable && c.mcnemar.pValue !== null ? num(c.mcnemar.pValue, 4) : 'N/A'}</td>
                          <td data-num>${num(c.pairedBootstrap.pValueTwoSided, 4)}</td>
                          <td data-num>${num(c.permutation.pValueTwoSided, 4)}</td>
                          <td data-num>${holm ? num(holm.adjustedPValue, 4) : '—'}</td>
                          <td class="mono">${holm?.significant ? 'YES (p<=alpha)' : 'NO'}</td>
                        </tr>`;
                })
                    .join('')}
                  </tbody>
                </table>
              </div>
              <div style="margin-top:24px">${renderChartWidget(state, { kind: 'model_comparison' })}</div>`}
      `;
        }
        case 'visualization': {
            return `
        <p class="void-kicker">14 · ${tPair(lang, '12 SCIENTIFIC SVG FIGURES', '۱۲ نمودار علمی استاندارد')}</p>
        <h1 class="void-title">${tPair(lang, 'Visualization Studio', 'استودیوی تجسم علمی')}</h1>
        <p class="void-lead">${tPair(lang, 'Interactive scientific figures rendered directly in SVG with tabular hover inspection and lossless SVG, PNG, and CSV export.', 'رسم مستقیم ۱۲ نمودار علمی با بردارهای SVG، خوانش دقیق مقادیر با نشانگر و خروجی SVG، PNG و CSV.')}</p>
        ${renderChartWidget(state, { kind: state.activeChartKind, allowSelector: true, showFilters: true })}
      `;
        }
        case 'experiments': {
            return `
        <p class="void-kicker">15 · ${tPair(lang, 'EXPERIMENT LIFECYCLE & INDEXEDDB', 'مدیریت چرخه آزمایش و پایگاه‌داده مرورگر')}</p>
        <h1 class="void-title">${tPair(lang, 'Experiment Manager', 'مدیریت آزمایش‌ها')}</h1>
        <p class="void-lead">${tPair(lang, 'Create, inspect, duplicate, remove, back up, and restore persistent compositional generalization experiments.', 'ایجاد، ردیابی ۱۲ مرحله‌ای، تکثیر، حذف کنترل‌شده، پشتیبان‌گیری و بازیابی آزمایش‌های پژوهشی.')}</p>

        ${exp
                ? `<div class="void-zone" style="margin-bottom:24px">
                <h2 class="void-section-title">${tPair(lang, '12-Step Research Lifecycle Progress', 'پیشرفت چرخه ۱۲ مرحله‌ای پژوهش')}</h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">
                  ${LIFECYCLE_STEPS.map((st, idx) => {
                    const done = idx < 2 ||
                        (exp.dataset && idx < 6) ||
                        (exp.evaluations.length > 0 && idx < 11) ||
                        (state.lastBundle && idx === 11);
                    return `<div class="mono" style="padding:8px;border:1px solid ${done ? 'var(--void-ice)' : 'var(--void-hairline)'};font-size:0.75rem;color:${done ? 'var(--void-ice)' : 'var(--void-steel)'}">
                      ${escHtml(lang === 'fa' ? st.fa : st.en)}
                    </div>`;
                }).join('')}
                </div>
              </div>`
                : ''}

        <div class="void-grid-2">
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Create New Experiment', 'ایجاد آزمایش جدید')}</h2>
            <form data-form="create-experiment">
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Experiment Title', 'عنوان آزمایش')}</label>
                <input class="void-input" name="name" required placeholder="Study 01 — Structural Depth Extrapolation" />
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Research Question', 'پرسش پژوهش')}</label>
                <input class="void-input" name="researchQuestion" value="Does the evaluated model generalize across novel structural recursion?" />
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Hypothesis', 'فرضیه پژوهش')}</label>
                <input class="void-input" name="hypothesis" value="Accuracy will degrade monotonically above training depth L3." />
              </div>
              <div class="void-grid-3" style="gap:10px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Benchmark', 'بنچمارک')}</label>
                  <select class="void-select" name="benchmarkId">
                    <option value="benchmark_a_synthetic">A — Synthetic</option>
                    <option value="benchmark_b_relational">B — Relational</option>
                    <option value="benchmark_c_linguistic">C — Linguistic</option>
                    <option value="benchmark_d_visual">D — Visual</option>
                    <option value="benchmark_e_symbolic">E — Symbolic</option>
                    <option value="benchmark_f_multistep">F — Multi-Step</option>
                    <option value="benchmark_g_complexity">G — Complexity</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Size', 'حجم داده')}</label>
                  <input class="void-input mono" type="number" name="size" min="10" max="300" value="60" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Seed', 'بذر')}</label>
                  <input class="void-input mono" type="number" name="seed" value="2026" />
                </div>
              </div>
              <button type="submit" class="void-btn primary">${tPair(lang, 'Create & Generate Dataset', 'ایجاد آزمایش و تولید داده')}</button>
            </form>
          </div>

          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Saved Experiments & Backup', 'آزمایش‌های ذخیره‌شده و پشتیبان‌گیری')}</h2>
            <div class="void-btn-row" style="margin-bottom:14px">
              <button type="button" class="void-btn void-btn-sm" data-action="export-backup">${tPair(lang, 'Export All Backup JSON', 'خروجی پشتیبان کامل JSON')}</button>
              <label class="void-btn void-btn-sm" style="cursor:pointer">
                ${tPair(lang, 'Restore Backup JSON', 'بازیابی پشتیبان JSON')}
                <input type="file" accept=".json" style="display:none" data-action="restore-backup-file" />
              </label>
            </div>
            <div class="void-table-wrap">
              <table class="void-table">
                <thead><tr><th>Experiment</th><th>Status</th><th>Models</th><th>Actions</th></tr></thead>
                <tbody>
                  ${state.experiments.length === 0
                ? `<tr><td colspan="4" class="void-muted">${tPair(lang, 'No persisted experiments yet.', 'هنوز آزمایشی ذخیره نشده است.')}</td></tr>`
                : state.experiments
                    .map((e) => {
                    const isActive = e.id === exp?.id;
                    const isPendingDel = state.pendingDeleteId === e.id;
                    return `<tr>
                              <td>
                                <strong>${escHtml(e.name)}</strong><br/>
                                <span class="void-muted mono">${escHtml(e.datasetHash)} · N=${e.datasetSize}</span>
                              </td>
                              <td class="mono">${escHtml(e.executionStatus)}</td>
                              <td class="mono">${e.evaluations.length}</td>
                              <td>
                                <div class="void-btn-row">
                                  <button type="button" class="void-btn void-btn-sm${isActive ? ' primary' : ''}" data-action="select-exp" data-id="${escHtml(e.id)}">${isActive ? tPair(lang, 'Active', 'فعال') : tPair(lang, 'Open', 'باز کردن')}</button>
                                  <button type="button" class="void-btn void-btn-sm" data-action="dup-exp" data-id="${escHtml(e.id)}">${tPair(lang, 'Duplicate', 'تکثیر')}</button>
                                  ${isPendingDel
                        ? `<button type="button" class="void-btn void-btn-sm danger" data-action="confirm-del-exp" data-id="${escHtml(e.id)}">${tPair(lang, 'Confirm Delete', 'تأیید حذف')}</button>
                                         <button type="button" class="void-btn void-btn-sm" data-action="cancel-del-exp">${tPair(lang, 'Cancel', 'انصراف')}</button>`
                        : `<button type="button" class="void-btn void-btn-sm danger" data-action="req-del-exp" data-id="${escHtml(e.id)}">${tPair(lang, 'Delete', 'حذف')}</button>`}
                                </div>
                              </td>
                            </tr>`;
                })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
        }
        case 'reproducibility': {
            const b = state.lastBundle;
            return `
        <p class="void-kicker">16 · ${tPair(lang, 'SHA-256 INTEGRITY FINGERPRINTING', 'اثرانگشت دیجیتال SHA-256')}</p>
        <h1 class="void-title">${tPair(lang, 'Reproducibility Center', 'مرکز بازتولیدپذیری')}</h1>
        <p class="void-lead">${tPair(lang, 'Verify deterministic configuration, dataset, and prediction SHA-256 hashes and export a self-contained portable reproducibility bundle.', 'راستی‌آزمایی هش‌های SHA-256 پیکربندی، داده و پیش‌بینی‌ها و دریافت بسته قابل حمل بازتولید علمی.')}</p>

        ${!b
                ? renderNotice(tPair(lang, 'Select or create an experiment to compute SHA-256 reproducibility hashes.', 'یک آزمایش را انتخاب یا ایجاد کنید تا بسته بازتولیدپذیری محاسبه شود.'), 'info')
                : `<div class="void-btn-row" style="margin-bottom:18px">
                <button type="button" class="void-btn primary" data-action="verify-bundle">${tPair(lang, 'Verify Bundle Integrity (Re-hash)', 'راستی‌آزمایی مجدد هش‌های بسته')}</button>
                <button type="button" class="void-btn" data-action="download-bundle">${tPair(lang, 'Download Reproducibility Bundle JSON', 'دانلود بسته JSON بازتولید')}</button>
              </div>
              ${state.bundleVerification
                    ? renderNotice(`${state.bundleVerification.verified ? 'VERIFIED' : 'MISMATCH'}: ${state.bundleVerification.details.join(' · ')}`, state.bundleVerification.verified ? 'ok' : 'danger')
                    : ''}
              <div class="void-table-wrap">
                <table class="void-table">
                  <tbody>
                    <tr><td>Engine Version</td><td class="mono">${escHtml(b.engineVersion)}</td></tr>
                    <tr><td>Protocol Version</td><td class="mono">${escHtml(b.protocolVersion)}</td></tr>
                    <tr><td>PRNG Algorithm</td><td class="mono">${escHtml(b.prngAlgorithm)}</td></tr>
                    <tr><td>Random Seed</td><td class="mono">${b.experiment.randomSeed}</td></tr>
                    <tr><td>Config SHA-256</td><td class="mono">${escHtml(b.hashes.configSha256)}</td></tr>
                    <tr><td>Dataset SHA-256</td><td class="mono">${escHtml(b.hashes.datasetSha256)}</td></tr>
                    <tr><td>Predictions SHA-256</td><td class="mono">${escHtml(b.hashes.predictionsSha256)}</td></tr>
                    <tr><td>Bundle Root SHA-256</td><td class="mono" style="color:var(--void-ice)">${escHtml(b.hashes.bundleSha256)}</td></tr>
                  </tbody>
                </table>
              </div>`}
      `;
        }
        case 'reports': {
            if (!exp || !state.lastBundle) {
                return `
          <p class="void-kicker">17 · ${tPair(lang, '15-SECTION ACADEMIC REPORTING', 'گزارش دانشگاهی ۱۵ بخشی')}</p>
          <h1 class="void-title">${tPair(lang, 'Scientific Reports', 'گزارش‌های علمی')}</h1>
          ${renderNotice(tPair(lang, 'Select or run an experiment first to compile a 15-section academic report.', 'ابتدا یک آزمایش اجرا یا انتخاب کنید تا گزارش علمی ۱۵ بخشی تولید شود.'), 'info')}
        `;
            }
            const doc = buildScientificReport({ experiment: exp, bundle: state.lastBundle, lang });
            return `
        <p class="void-kicker">17 · ${tPair(lang, 'MULTI-FORMAT SCIENTIFIC EXPORT', 'خروجی علمی چندقالبی')}</p>
        <h1 class="void-title">${tPair(lang, 'Scientific Reports', 'گزارش‌های علمی')}</h1>
        <div class="void-btn-row" style="margin-bottom:20px">
          <button type="button" class="void-btn primary" data-action="export-report-md">${tPair(lang, 'Export Markdown', 'خروجی Markdown')}</button>
          <button type="button" class="void-btn" data-action="export-report-html">${tPair(lang, 'Export HTML', 'خروجی HTML')}</button>
          <button type="button" class="void-btn" data-action="export-report-json">${tPair(lang, 'Export Experiment JSON', 'خروجی JSON')}</button>
          <button type="button" class="void-btn" data-action="export-report-csv">${tPair(lang, 'Export CSV', 'خروجی CSV')}</button>
          <button type="button" class="void-btn" data-action="export-report-jsonl">${tPair(lang, 'Export Dataset JSONL', 'خروجی JSONL')}</button>
        </div>

        <div class="void-zone">
          ${doc.sections
                .map((s) => `<div style="margin-bottom:18px;padding-bottom:14px;border-bottom:1px dotted var(--void-dotted)">
                <h2 class="void-subtitle">${s.number}. ${escHtml(s.title)}</h2>
                <p style="white-space:pre-line;margin:0;color:var(--void-pale);font-size:0.875rem">${escHtml(s.content)}</p>
              </div>`)
                .join('')}
        </div>
      `;
        }
        case 'documentation': {
            const docs = getDocumentationModules(lang);
            const qa = state.lastTestSummary;
            return `
        <p class="void-kicker">18 · ${tPair(lang, 'DOCUMENTATION & AUTOMATED QA VERIFICATION', 'مستندات فنی و آزمون خودکار کیفیت')}</p>
        <h1 class="void-title">${tPair(lang, 'Documentation & QA Suite', 'مستندات و آزمون کیفیت')}</h1>
        <p class="void-lead">${tPair(lang, 'Formal specification modules and an automated 22-test browser verification suite computing real pass rates and exact failure diagnostics.', 'مستندات فنی موتورهای علمی و مجموعه ۲۲ آزمون خودکار برای سنجش واقعی صحت محاسبات، پایداری داده، خروجی‌ها و چیدمان.')}</p>

        <div class="void-zone" style="margin-bottom:28px">
          <div class="void-btn-row" style="justify-content:space-between">
            <h2 class="void-section-title" style="border:none;margin:0;padding:0">${tPair(lang, 'Automated 22-Test Verification Suite', 'مجموعه ۲۲ آزمون خودکار اعتبارسنجی')}</h2>
            <button type="button" class="void-btn primary" data-action="run-qa-suite">${escHtml(tr(lang, 'runTests'))}</button>
          </div>
          ${qa
                ? `${renderMetricStrip([
                    { label: tPair(lang, 'Pass Rate', 'درصد موفقیت'), value: `${qa.passPercent}%`, note: qa.allPassed ? 'ALL PASSED' : 'FAILURES DETECTED' },
                    { label: tPair(lang, 'Passed', 'موفق'), value: `${qa.passed} / ${qa.total}` },
                    { label: tPair(lang, 'Failed', 'ناموفق'), value: String(qa.failed) },
                    { label: tPair(lang, 'Executed At', 'زمان اجرا'), value: qa.ranAt.slice(11, 19) },
                ])}
                <div class="void-table-wrap">
                  <table class="void-table">
                    <thead><tr><th>ID</th><th>Test Case</th><th>Module</th><th>Status</th><th>Time (ms)</th><th>Details / Error Location</th></tr></thead>
                    <tbody>
                      ${qa.results
                    .map((r) => `<tr>
                            <td class="mono">${escHtml(r.id)}</td>
                            <td>${escHtml(lang === 'fa' ? r.nameFa : r.nameEn)}</td>
                            <td class="mono void-muted">${escHtml(r.module)}</td>
                            <td class="mono" style="color:${r.passed ? 'var(--void-ok)' : 'var(--void-danger)'}">${r.passed ? 'PASS' : 'FAIL'}</td>
                            <td data-num>${r.durationMs.toFixed(2)}</td>
                            <td class="void-muted">${escHtml(r.details)}${r.errorLocation ? ` (${escHtml(r.errorLocation)})` : ''}</td>
                          </tr>`)
                    .join('')}
                    </tbody>
                  </table>
                </div>`
                : renderNotice(tPair(lang, 'Click "Run Verification Suite" to execute all 22 live deterministic tests in this browser.', 'برای اجرای زنده هر ۲۲ آزمون علمی و سیستمی روی دکمه اجرا کلیک کنید.'), 'info')}
        </div>

        <div class="void-grid-2">
          ${docs
                .map((d) => `<div class="void-zone">
                <h2 class="void-subtitle">${escHtml(lang === 'fa' ? d.titleFa : d.titleEn)}</h2>
                <p class="void-muted" style="white-space:pre-line">${escHtml(lang === 'fa' ? d.bodyFa : d.bodyEn)}</p>
              </div>`)
                .join('')}
        </div>
      `;
        }
        case 'references': {
            return `
        <p class="void-kicker">19 · ${tPair(lang, 'VERIFIED PEER-REVIEWED LITERATURE', 'مراجع علمی داوری‌شده')}</p>
        <h1 class="void-title">${tPair(lang, 'Scientific References', 'منابع علمی')}</h1>
        <p class="void-lead">${tPair(lang, 'Primary foundational literature motivating CGL benchmarks, split protocols, and relational/structural diagnostics.', 'مقالات بنیادین داوری‌شده که طراحی بنچمارک‌ها، پروتکل جداسازی و تحلیل‌های رابطه‌ای و ساختاری CGL بر پایه آن‌ها بنا شده است.')}</p>
        <div class="void-table-wrap">
          <table class="void-table">
            <thead><tr><th>Citation</th><th>Venue</th><th>Related CGL Module</th><th>Link</th></tr></thead>
            <tbody>
              ${ACADEMIC_REFERENCES.map((ref) => `<tr>
                  <td>
                    <strong>${escHtml(ref.title)}</strong><br/>
                    <span class="void-muted">${escHtml(ref.authors)} (${ref.year})</span><br/>
                    <span class="void-muted">${escHtml(lang === 'fa' ? ref.summaryFa : ref.summaryEn)}</span>
                  </td>
                  <td class="void-muted">${escHtml(ref.venue)}</td>
                  <td class="mono">${escHtml(lang === 'fa' ? ref.relatedModuleFa : ref.relatedModuleEn)}</td>
                  <td><a href="${escHtml(ref.doiOrUrl)}" target="_blank" rel="noopener noreferrer">${tPair(lang, 'Open Paper', 'مشاهده مقاله')}</a></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
        }
        case 'about': {
            return `
        <p class="void-kicker">20 · ${tPair(lang, 'INSTITUTIONAL AI TOOLS INITIATIVE', 'ابتکار ابزارهای پژوهشی هوش مصنوعی')}</p>
        <h1 class="void-title">${tPair(lang, 'About CGL — Research Instrument No. 02', 'درباره CGL — ابزار پژوهشی شماره ۰۲')}</h1>
        <p class="void-lead">${tPair(lang, 'A modular, offline-capable scientific instrument for systematic, relational, and structural compositional generalization.', 'یک ابزار علمی ماژولار و آفلاین برای پژوهش دقیق درباره تعمیم ترکیبی، رابطه‌ای و ساختاری در هوش مصنوعی.')}</p>

        <div class="void-grid-2">
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Attribution & Institutional Context', 'شناسنامه علمی و سازمانی')}</h2>
            <p><strong>${tPair(lang, 'Founder & Developer:', 'بنیان‌گذار و توسعه‌دهنده:')}</strong> Alireza Yazdi (علیرضا یزدی)</p>
            <p><strong>${tPair(lang, 'Research Environment:', 'بستر پژوهشی:')}</strong> Sharif University of Technology — Machine Learning Research Environment</p>
            <p><strong>${tPair(lang, 'Initiative:', 'ابتکار:')}</strong> Institutional AI Tools Initiative — Research Instrument No. 02</p>
            <p><strong>${tPair(lang, 'License:', 'مجوز:')}</strong> MIT Open Research License (Offline-capable, zero external telemetry)</p>
          </div>
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Ten Scientific Ethics Principles', 'ده اصل اخلاق علمی آزمایشگاه')}</h2>
            <ol class="void-muted" style="padding-inline-start:20px;margin:0">
              <li>${tPair(lang, 'Never equate accuracy on bounded splits with human understanding.', 'برابری‌ندادن دقت محدود با فهم انسانی.')}</li>
              <li>${tPair(lang, 'Always audit train/test leakage before reporting generalization.', 'ممیزی اجباری نشت داده پیش از گزارش تعمیم.')}</li>
              <li>${tPair(lang, 'Label demonstration runs explicitly as DEMONSTRATION.', 'برچسب‌گذاری صریح داده‌های نمایشی.')}</li>
              <li>${tPair(lang, 'Report confidence intervals, effect sizes, and multiple-comparison corrections.', 'گزارش بازه اطمینان، اندازه اثر و تصحیح مقایسه‌های متعدد.')}</li>
              <li>${tPair(lang, 'Archive SHA-256 seeds, hashes, and protocol versions for full reproducibility.', 'بایگانی بذر تصادفی و هش‌های SHA-256 برای بازتولیدپذیری کامل.')}</li>
            </ol>
          </div>
        </div>
      `;
        }
        default:
            return '';
    }
}
