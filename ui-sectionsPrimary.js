import { appStore } from './core-appState.js';
import { CONCEPTUAL_DISTINCTIONS } from './core-docsAndRefs.js';
import { tr } from './core-i18n.js';
import { BENCHMARK_SPECS } from './engines-benchmarks.js';
import { DEFAULT_PRIMITIVE_LEXICON } from './engines-composition.js';
import { FORMAL_RELATIONS, invertRelationExpression } from './engines-relations.js';
import { STRUCTURAL_LEVELS } from './engines-structure.js';
import { SYSTEMATICITY_METRIC_DEFINITIONS } from './engines-systematicity.js';
import { renderChartWidget } from './ui-chartsPanel.js';
import { escHtml, num, pct, renderAstText, renderMetricStrip, renderNotice, tPair } from './ui-helpers.js';
const COMPOSITION_TYPES = [
    { id: 'simple', en: 'Simple Attribute-Object', fa: 'ترکیب ساده ویژگی-شیء' },
    { id: 'multi_attribute', en: 'Multi-Attribute Binding', fa: 'ترکیب چندویژگی' },
    { id: 'object_relation', en: 'Object-Relation-Object', fa: 'رابطه بین اشیا' },
    { id: 'nested', en: 'Nested Structure', fa: 'ساختار تودرتو' },
    { id: 'sequential', en: 'Sequential Composition', fa: 'ترکیب ترتیبی' },
    { id: 'conditional', en: 'Conditional Composition', fa: 'ترکیب شرطی' },
    { id: 'hierarchical', en: 'Hierarchical Composition', fa: 'ترکیب سلسله‌مراتبی' },
    { id: 'multi_relational', en: 'Multi-Relational Composition', fa: 'ترکیب چندرابطه‌ای' },
];
export function renderPrimarySection(state) {
    const exp = appStore.getActiveExperiment();
    const lang = state.lang;
    const ev0 = exp?.evaluations[0] ?? null;
    switch (state.section) {
        case 'overview': {
            const dsCount = exp?.dataset ? exp.dataset.train.length + exp.dataset.test.length : 0;
            return `
        <p class="void-kicker">${escHtml(tr(lang, 'brandSub'))}</p>
        <h1 class="void-title">${escHtml(tr(lang, 'heroTitle'))}</h1>
        <p class="void-lead">${escHtml(tr(lang, 'heroQuestion'))}</p>

        <div class="void-btn-row" style="margin-bottom:28px">
          <button type="button" class="void-btn primary" data-action="quick-experiment">${escHtml(tr(lang, 'quickExperiment'))}</button>
          <button type="button" class="void-btn" data-action="enter-cinema">${escHtml(tr(lang, 'spatialMode'))}</button>
          <button type="button" class="void-btn" data-action="go-section" data-section="generator">${tPair(lang, 'Open Composition Generator', 'ورود به موتور تولید ترکیب')}</button>
          <button type="button" class="void-btn" data-action="go-section" data-section="benchmarks">${tPair(lang, 'Explore Benchmarks A–G', 'کاوشگر بنچمارک‌ها A–G')}</button>
        </div>

        ${exp?.isDemonstration || ev0?.isDemonstration
                ? renderNotice(tr(lang, 'demoBanner'), 'warn')
                : ''}

        ${renderMetricStrip([
                {
                    label: tr(lang, 'activeExperiment'),
                    value: exp ? exp.name.slice(0, 26) : tPair(lang, 'None', 'ندارد'),
                    note: exp ? `${exp.executionStatus} · ${exp.splitStrategy}` : tPair(lang, 'Use Quick Experiment or Create New', 'آزمایش سریع را اجرا کنید'),
                },
                {
                    label: tPair(lang, 'Dataset Samples', 'تعداد نمونه‌ها'),
                    value: String(dsCount),
                    note: exp?.dataset ? `${exp.dataset.train.length} train / ${exp.dataset.test.length} test` : '0 train / 0 test',
                },
                {
                    label: tPair(lang, 'Unseen Accuracy', 'دقت تعمیم جدید'),
                    value: ev0 ? pct(ev0.unseenAccuracy) : '—',
                    note: ev0 ? `${ev0.model.name}${ev0.isDemonstration ? ' [DEMO]' : ''}` : tPair(lang, 'Awaiting model predictions', 'در انتظار خروجی مدل'),
                },
                {
                    label: tr(lang, 'leakageStatus'),
                    value: exp?.dataset ? exp.dataset.integrity.leakageRisk : '—',
                    note: exp?.dataset ? `${exp.dataset.integrity.exactOverlapCount} exact overlap` : tPair(lang, 'Unvalidated', 'بررسی‌نشده'),
                },
            ])}

        <div class="void-grid-3" style="margin-top:28px">
          <div class="void-zone">
            <h2 class="void-subtitle">${tPair(lang, '01 · Systematic Recombination', '۰۱ · بازترکیب نظام‌مند')}</h2>
            <p class="void-muted">${tPair(lang, 'Separates surface memorization from genuine constituent recombination across controlled splits, Latin-square bindings, and AST depth extrapolation.', 'جداسازی حفظ سطحی از بازترکیب واقعی اجزای پایه با استفاده از تقسیم‌های کنترل‌شده، اتصال مربع لاتین و برون‌یابی عمق درخت نحو.')}</p>
          </div>
          <div class="void-zone">
            <h2 class="void-subtitle">${tPair(lang, '02 · Inferential Discipline', '۰۲ · سخت‌گیری آماری')}</h2>
            <p class="void-muted">${tPair(lang, 'Every comparative claim requires identical dataset hashes, McNemar / Paired Bootstrap / Permutation tests, Cohen’s h, and Holm-Bonferroni correction.', 'هر مقایسه علمی منوط به یکسانی هش داده، آزمون‌های مک‌نمار، بوت‌استرپ جفتی، جایگشتی، اندازه اثر کوهن h و تصحیح هولم-بونفرونی است.')}</p>
          </div>
          <div class="void-zone">
            <h2 class="void-subtitle">${tPair(lang, '03 · Spatial & Portable Lab', '۰۳ · آزمایشگاه فضایی و بازتولیدپذیر')}</h2>
            <p class="void-muted">${tPair(lang, 'Inspect interactive 3D compositional topology in XR Blocks / WebXR while fingerprinting configurations, splits, and predictions via SHA-256.', 'مشاهده و لمس ساختار ترکیبی سه‌بعدی در محیط XR Blocks هم‌زمان با ثبت اثرانگشت SHA-256 برای بازتولید کامل پژوهش.')}</p>
          </div>
        </div>
      `;
        }
        case 'foundations': {
            return `
        <p class="void-kicker">02 · ${tPair(lang, 'EPISTEMOLOGY & TAXONOMY', 'معرفت‌شناسی و رده‌بندی مفهومی')}</p>
        <h1 class="void-title">${tPair(lang, 'Research Foundations', 'مبانی نظری پژوهش')}</h1>
        <p class="void-lead">${tPair(lang, 'CGL distinguishes eight distinct generalization phenomena so empirical scores are never conflated with human-like understanding.', 'آزمایشگاه CGL میان هشت مفهوم علمی متمایز تفکیک قائل می‌شود تا هیچ معیار عددی منفردی به اشتباه به عنوان درک انسانی تفسیر نشود.')}</p>

        ${renderNotice(tPair(lang, 'Epistemic Boundary: No single metric proves genuine understanding or human cognition in an AI model. CGL measures empirical evidence under explicit split assumptions.', 'مرز معرفت‌شناختی: هیچ معیار منفردی به‌تنهایی اثبات‌کننده درک واقعی یا فهم انسانی در مدل نیست. CGL تنها شواهد تجربی را تحت پیش‌فرض‌های صریح می‌سنجد.'), 'info')}

        <div class="void-table-wrap">
          <table class="void-table">
            <thead>
              <tr>
                <th>${tPair(lang, 'Concept', 'مفهوم')}</th>
                <th>${tPair(lang, 'Formal Definition', 'تعریف صوری')}</th>
                <th>${tPair(lang, 'CGL Diagnostic Criterion', 'معیار تشخیصی در CGL')}</th>
              </tr>
            </thead>
            <tbody>
              ${CONCEPTUAL_DISTINCTIONS.map((c) => `<tr>
                  <td><strong>${escHtml(lang === 'fa' ? c.termFa : c.termEn)}</strong></td>
                  <td>${escHtml(lang === 'fa' ? c.definitionFa : c.definitionEn)}</td>
                  <td class="void-muted">${escHtml(lang === 'fa' ? c.diagnosticTestFa : c.diagnosticTestEn)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
        }
        case 'generator': {
            const sample = exp?.dataset?.test[0] ?? exp?.dataset?.train[0] ?? state.customSamples[0] ?? null;
            return `
        <p class="void-kicker">03 · ${tPair(lang, 'SYSTEMATIC PRIMITIVE ENGINE', 'موتور تولید ترکیب‌های نظام‌مند')}</p>
        <h1 class="void-title">${tPair(lang, 'Composition Generator', 'موتور تولید ترکیب')}</h1>
        <p class="void-lead">${tPair(lang, 'Compose individual structured expressions manually or generate seeded, duplicate-free batches across 10 primitive pools and 8 formal composition schemas.', 'ساخت دستی ساختارهای ترکیبی یا تولید انبوه با بذر قطعی و حذف موارد تکراری در ۱۰ مخزن اجزای پایه و ۸ الگوی ترکیبی صوری.')}</p>

        <div class="void-grid-2">
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Manual Composition Builder', 'سازنده دستی ترکیب')}</h2>
            <form data-form="manual-composition">
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Composition Schema', 'الگوی ترکیب')}</label>
                <select class="void-select" name="type">
                  ${COMPOSITION_TYPES.map((t) => `<option value="${t.id}">${escHtml(lang === 'fa' ? t.fa : t.en)}</option>`).join('')}
                </select>
              </div>
              <div class="void-grid-2" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Attribute 1', 'ویژگی ۱')}</label>
                  <select class="void-select" name="attribute1">
                    ${DEFAULT_PRIMITIVE_LEXICON.attributes.map((a) => `<option value="${escHtml(a)}">${escHtml(a)}</option>`).join('')}
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Object 1', 'شیء ۱')}</label>
                  <select class="void-select" name="object1">
                    ${DEFAULT_PRIMITIVE_LEXICON.objects.map((o) => `<option value="${escHtml(o)}">${escHtml(o)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="void-grid-3" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Relation', 'رابطه')}</label>
                  <select class="void-select" name="relation">
                    ${DEFAULT_PRIMITIVE_LEXICON.relations.map((r) => `<option value="${escHtml(r)}">${escHtml(r)}</option>`).join('')}
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Attribute 2', 'ویژگی ۲')}</label>
                  <select class="void-select" name="attribute2">
                    ${DEFAULT_PRIMITIVE_LEXICON.attributes.map((a, i) => `<option value="${escHtml(a)}"${i === 1 ? ' selected' : ''}>${escHtml(a)}</option>`).join('')}
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Object 2', 'شیء ۲')}</label>
                  <select class="void-select" name="object2">
                    ${DEFAULT_PRIMITIVE_LEXICON.objects.map((o, i) => `<option value="${escHtml(o)}"${i === 1 ? ' selected' : ''}>${escHtml(o)}</option>`).join('')}
                  </select>
                </div>
              </div>
              <div class="void-grid-3" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Operator', 'عملگر')}</label>
                  <select class="void-select" name="operator">
                    ${DEFAULT_PRIMITIVE_LEXICON.operators.map((op) => `<option value="${escHtml(op)}">${escHtml(op)}</option>`).join('')}
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Condition', 'شرط')}</label>
                  <select class="void-select" name="condition">
                    ${DEFAULT_PRIMITIVE_LEXICON.conditions.map((c) => `<option value="${escHtml(c)}">${escHtml(c)}</option>`).join('')}
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Depth', 'عمق')}</label>
                  <input class="void-input mono" type="number" name="depth" min="1" max="6" value="3" />
                </div>
              </div>
              <button type="submit" class="void-btn primary">${tPair(lang, 'Build & Add to Active Dataset', 'ساخت و افزودن به مجموعه‌داده')}</button>
            </form>
          </div>

          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Seeded Batch Generator', 'تولید انبوه با بذر قطعی')}</h2>
            <form data-form="batch-composition">
              <div class="void-grid-2" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Sample Count', 'تعداد نمونه')}</label>
                  <input class="void-input mono" type="number" name="count" min="6" max="400" value="60" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Random Seed', 'بذر تصادفی')}</label>
                  <input class="void-input mono" type="number" name="seed" value="${exp?.randomSeed ?? 2026}" />
                </div>
              </div>
              <div class="void-grid-2" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Min Depth', 'حداقل عمق')}</label>
                  <input class="void-input mono" type="number" name="minDepth" min="1" max="6" value="1" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Max Depth', 'حداکثر عمق')}</label>
                  <input class="void-input mono" type="number" name="maxDepth" min="1" max="6" value="5" />
                </div>
              </div>
              <div class="void-grid-2" style="gap:12px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Split Strategy', 'راهبرد تقسیم')}</label>
                  <select class="void-select" name="strategy">
                    <option value="composition">Composition Holdout</option>
                    <option value="component">Component Holdout</option>
                    <option value="relation">Relation Holdout</option>
                    <option value="structural">Structural Depth Extrapolation</option>
                    <option value="random_baseline">Random Baseline (Leakage Control)</option>
                  </select>
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Scenario', 'سناریوی تعمیم')}</label>
                  <select class="void-select" name="scenario">
                    <option value="novel_combination">Novel Combination</option>
                    <option value="novel_component">Novel Component</option>
                    <option value="novel_relation">Novel Relation</option>
                    <option value="novel_structure">Novel Structure</option>
                    <option value="novel_component_and_structure">Novel Component + Structure</option>
                  </select>
                </div>
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Included Types', 'انواع ترکیب مجاز')}</label>
                <div class="void-check-grid">
                  ${COMPOSITION_TYPES.map((t, idx) => `<label class="void-check"><input type="checkbox" name="types" value="${t.id}"${idx < 5 ? ' checked' : ''} /> ${escHtml(lang === 'fa' ? t.fa : t.en)}</label>`).join('')}
                </div>
              </div>
              <label class="void-check" style="margin-bottom:16px">
                <input type="checkbox" name="replace" checked /> ${tPair(lang, 'Replace existing samples in active experiment', 'جایگزینی نمونه‌های قبلی آزمایش فعال')}
              </label>
              <div>
                <button type="submit" class="void-btn primary">${tPair(lang, 'Generate Controlled Dataset', 'تولید مجموعه‌داده کنترل‌شده')}</button>
              </div>
            </form>
          </div>
        </div>

        ${sample
                ? `<hr class="void-rule" />
               <h2 class="void-section-title">${tPair(lang, 'Inspected Sample Structure & AST', 'ساختار و درخت نحو نمونه فعال')}</h2>
               <div class="void-grid-2">
                 <div>
                   <p class="mono" style="color:var(--void-ice)">${escHtml(sample.expression)}</p>
                   <p class="void-muted mono">${tPair(lang, 'Canonical:', 'فرم کانونیک:')} ${escHtml(sample.canonicalForm)}</p>
                   <p class="void-muted mono">${tPair(lang, 'Ground Truth:', 'پاسخ مرجع:')} ${escHtml(sample.groundTruth)}</p>
                   <pre class="void-code-block">${escHtml(renderAstText(sample.ast))}</pre>
                 </div>
                 <div>${renderChartWidget(state, { kind: 'composition_graph' })}</div>
               </div>`
                : ''}
      `;
        }
        case 'systematicity': {
            return `
        <p class="void-kicker">04 · ${tPair(lang, 'SEEN VS NOVEL GENERALIZATION', 'تعمیم دیده‌شده در برابر ترکیب‌های جدید')}</p>
        <h1 class="void-title">${tPair(lang, 'Systematicity Laboratory', 'آزمایشگاه تعمیم نظام‌مند')}</h1>
        <p class="void-lead">${tPair(lang, 'Quantify whether accuracy on observed primitives transfers to held-out combinations without collapsing under increasing structural depth.', 'اندازه‌گیری میزان انتقال دقت از اجزای دیده‌شده به ترکیب‌های جدید و پایش افت عملکرد با افزایش عمق ساختاری.')}</p>

        ${!ev0
                ? renderNotice(tr(lang, 'noEvalBanner'), 'warn')
                : `${ev0.isDemonstration ? renderNotice(tr(lang, 'demoBanner'), 'warn') : ''}
               ${renderMetricStrip([
                    { label: tPair(lang, 'Seen Accuracy', 'دقت داده‌های دیده‌شده'), value: pct(ev0.seenAccuracy) },
                    { label: tPair(lang, 'Novel Composition Accuracy', 'دقت ترکیب جدید'), value: pct(ev0.unseenAccuracy) },
                    { label: tPair(lang, 'Generalization Gap', 'شکاف تعمیم'), value: pct(ev0.generalizationGap), note: 'Acc(seen) - Acc(unseen)' },
                    { label: tPair(lang, 'Complexity-Adj. Acc (CGL)', 'دقت تعدیل‌شده پیچیدگی'), value: pct(ev0.complexityAdjustedAccuracy), note: tPair(lang, 'Proposed diagnostic', 'شاخص تشخیصی پیشنهادی') },
                    { label: tPair(lang, 'Transfer Rate (CGL)', 'نرخ انتقال ترکیبی'), value: num(ev0.compositionalTransferRate, 3), note: 'Acc(unseen)/Acc(seen)' },
                ])}
               <div class="void-grid-2">
                 <div>${renderChartWidget(state, { kind: 'seen_vs_unseen' })}</div>
                 <div>${renderChartWidget(state, { kind: 'compositional_accuracy_curve' })}</div>
               </div>
               <h2 class="void-section-title" style="margin-top:24px">${tPair(lang, 'Accuracy Breakdown by Depth & Composition Type', 'تفکیک دقت بر اساس عمق و نوع ترکیب')}</h2>
               <div class="void-grid-2">
                 <div class="void-table-wrap">
                   <table class="void-table">
                     <thead><tr><th>Depth</th><th>Total</th><th>Correct</th><th>Accuracy</th></tr></thead>
                     <tbody>${ev0.byDepth.map((d) => `<tr><td class="mono">L${d.depth}</td><td data-num>${d.total}</td><td data-num>${d.correct}</td><td data-num>${pct(d.accuracy)}</td></tr>`).join('')}</tbody>
                   </table>
                 </div>
                 <div class="void-table-wrap">
                   <table class="void-table">
                     <thead><tr><th>Composition Type</th><th>Total</th><th>Correct</th><th>Accuracy</th></tr></thead>
                     <tbody>${ev0.byType.map((t) => `<tr><td class="mono">${escHtml(t.type)}</td><td data-num>${t.total}</td><td data-num>${t.correct}</td><td data-num>${pct(t.accuracy)}</td></tr>`).join('')}</tbody>
                   </table>
                 </div>
               </div>`}

        <h2 class="void-section-title" style="margin-top:28px">${tPair(lang, 'Formal Metric Definitions (Standard vs. Proposed CGL)', 'تعریف ریاضی معیارها (استاندارد در برابر شاخص پیشنهادی CGL)')}</h2>
        <div class="void-table-wrap">
          <table class="void-table">
            <thead><tr><th>${tPair(lang, 'Metric', 'معیار')}</th><th>${tPair(lang, 'Status', 'جایگاه علمی')}</th><th>${tPair(lang, 'Formula', 'فرمول ریاضی')}</th><th>${tPair(lang, 'Scope Note', 'توضیح دامنه')}</th></tr></thead>
            <tbody>
              ${SYSTEMATICITY_METRIC_DEFINITIONS.map((m) => `<tr>
                  <td><strong>${escHtml(m.metric)}</strong></td>
                  <td class="mono">${m.isStandardEstablishedMetric ? tPair(lang, 'Standard', 'استاندارد') : tPair(lang, 'Proposed Diagnostic', 'پیشنهادی CGL')}</td>
                  <td class="mono">${escHtml(m.formula)}</td>
                  <td class="void-muted">${escHtml(m.note)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
        }
        case 'attribute_binding': {
            const br = state.bindingReport;
            return `
        <p class="void-kicker">05 · ${tPair(lang, 'CROSS-COMBINATION INTERFERENCE', 'تداخل اتصال ویژگی به شیء')}</p>
        <h1 class="void-title">${tPair(lang, 'Attribute Binding Laboratory', 'آزمایشگاه اتصال ویژگی')}</h1>
        <p class="void-lead">${tPair(lang, 'Diagnose whether models bind attributes to the correct entities (e.g., Red Car + Blue Bicycle -> Blue Car + Red Bicycle) without swap errors.', 'تشخیص اینکه مدل ویژگی‌ها را به درستی به اشیا متصل می‌کند یا دچار خطای جابه‌جایی (Swap Error) می‌شود.')}</p>

        <form class="void-btn-row" data-form="binding-lab" style="margin-bottom:20px">
          <input class="void-input mono" style="width:130px" type="number" name="seed" value="${exp?.randomSeed ?? 2026}" />
          <label class="void-check"><input type="checkbox" name="includeMulti" checked /> ${tPair(lang, 'Include multi-object interference pairs', 'شامل جفت‌های چندشیئی تداخلی')}</label>
          <button type="submit" class="void-btn primary">${tPair(lang, 'Generate Latin-Square Binding Split', 'تولید مجموعه مربع لاتین اتصال ویژگی')}</button>
          <button type="button" class="void-btn" data-action="run-demo-profile" data-profile="attribute_swapper">${tPair(lang, 'Test Demo Attribute-Swapper [DEMO]', 'آزمایش پروفایل جابه‌جاگر ویژگی [DEMO]')}</button>
        </form>

        ${!br || br.totalPairs === 0
                ? renderNotice(tPair(lang, 'Generate a binding dataset and evaluate predictions to inspect swap and misassignment rates.', 'ابتدا مجموعه اتصال ویژگی را بسازید و پیش‌بینی مدل را ارزیابی کنید.'), 'info')
                : `${renderMetricStrip([
                    { label: tPair(lang, 'Binding Accuracy', 'دقت اتصال'), value: pct(br.bindingAccuracy) },
                    { label: tPair(lang, 'Swap Errors', 'خطای جابه‌جایی'), value: String(br.swapErrorCount) },
                    { label: tPair(lang, 'Misassignments', 'انتساب نادرست'), value: String(br.misassignmentCount) },
                    { label: tPair(lang, 'Partial Recognition', 'تشخیص ناقص'), value: String(br.partialRecognitionCount) },
                    { label: tPair(lang, 'Depth Degradation Slope', 'شیب افت در عمق'), value: num(br.complexityDegradationSlope, 3) },
                ])}
              ${renderChartWidget(state, { kind: 'attribute_binding_heatmap' })}
              <div class="void-table-wrap" style="margin-top:20px">
                <table class="void-table">
                  <thead><tr><th>Sample</th><th>Expression</th><th>Ground Truth</th><th>Predicted</th><th>Diagnosis</th></tr></thead>
                  <tbody>
                    ${br.diagnosticCases
                    .slice(0, 20)
                    .map((dc) => `<tr>
                          <td class="mono">${escHtml(dc.sampleId)}</td>
                          <td>${escHtml(dc.expression)}</td>
                          <td class="mono">${escHtml(dc.groundTruth)}</td>
                          <td class="mono">${escHtml(dc.predicted || '—')}</td>
                          <td class="mono">${escHtml(dc.diagnosis)}</td>
                        </tr>`)
                    .join('')}
                  </tbody>
                </table>
              </div>`}
      `;
        }
        case 'relations': {
            const rr = state.relationReport;
            const sampleInv = invertRelationExpression('Alpha', 'above', 'Beta');
            return `
        <p class="void-kicker">06 · ${tPair(lang, 'INVERSION, SYMMETRY & MULTI-HOP', 'وارونگی، تقارن و استنتاج چندگامی')}</p>
        <h1 class="void-title">${tPair(lang, 'Relational Reasoning Laboratory', 'آزمایشگاه استدلال رابطه‌ای')}</h1>
        <p class="void-lead">${tPair(lang, 'Evaluate abstract predicates across disjoint entity pools, formal inverse queries (A above B <-> B below A), and multi-hop transitive chains.', 'ارزیابی گزاره‌های رابطه‌ای انتزاعی روی موجودیت‌های دیده‌نشده، وارونگی صوری و زنجیره‌های استنتاجی چندگامی.')}</p>

        <form class="void-btn-row" data-form="relation-lab" style="margin-bottom:20px">
          <input class="void-input mono" style="width:120px" type="number" name="seed" value="${exp?.randomSeed ?? 2026}" />
          <input class="void-input mono" style="width:100px" type="number" name="count" min="10" max="200" value="40" />
          <label class="void-check"><input type="checkbox" name="reversals" checked /> ${tPair(lang, 'Inverse Queries', 'آزمون وارونگی')}</label>
          <label class="void-check"><input type="checkbox" name="multiHop" checked /> ${tPair(lang, 'Multi-Hop', 'چندگامی')}</label>
          <button type="submit" class="void-btn primary">${tPair(lang, 'Build Relational Suite', 'ساخت آزمون رابطه‌ای')}</button>
        </form>

        <div class="void-zone">
          <h2 class="void-section-title">${tPair(lang, 'Formal Relation Inversion Checker', 'آزمایشگر صوری وارونگی رابطه')}</h2>
          <form class="void-btn-row" data-form="invert-relation">
            <input class="void-input" style="width:140px" name="entityA" value="Alpha" />
            <select class="void-select" style="width:180px" name="relation">
              ${FORMAL_RELATIONS.map((r) => `<option value="${r.forward}">${escHtml(r.forward)} / ${escHtml(r.inverse)}</option>`).join('')}
            </select>
            <input class="void-input" style="width:140px" name="entityB" value="Beta" />
            <button type="submit" class="void-btn">${tPair(lang, 'Compute Formal Inverse', 'محاسبه وارون صوری')}</button>
          </form>
          <p class="void-muted mono" id="cgl-inversion-output" style="margin-top:10px">
            Example: Alpha above Beta -> ${escHtml(sampleInv.expression)} [${escHtml(sampleInv.groundTruth)}]
          </p>
        </div>

        ${rr && rr.totalEvaluated > 0
                ? `${renderMetricStrip([
                    { label: tPair(lang, 'Relation Accuracy', 'دقت رابطه'), value: pct(rr.relationAccuracy) },
                    { label: tPair(lang, 'Reversal Accuracy', 'دقت وارونگی'), value: pct(rr.reversalAccuracy) },
                    { label: tPair(lang, 'Multi-Hop Accuracy', 'دقت چندگامی'), value: pct(rr.multiHopAccuracy) },
                    { label: tPair(lang, 'Relational Transfer', 'انتقال رابطه‌ای'), value: num(rr.relationalTransferScore, 3) },
                ])}
              ${renderChartWidget(state, { kind: 'relation_transfer_matrix' })}`
                : ''}

        <div class="void-table-wrap" style="margin-top:24px">
          <table class="void-table">
            <thead><tr><th>Key</th><th>Forward</th><th>Inverse</th><th>Symmetric</th><th>Transitive</th><th>Formal Law</th></tr></thead>
            <tbody>
              ${FORMAL_RELATIONS.map((r) => `<tr>
                  <td class="mono">${escHtml(r.key)}</td>
                  <td class="mono">${escHtml(r.forward)}</td>
                  <td class="mono">${escHtml(r.inverse)}</td>
                  <td class="mono">${r.symmetric ? 'Yes' : 'No'}</td>
                  <td class="mono">${r.transitive ? 'Yes' : 'No'}</td>
                  <td class="mono">${escHtml(r.formalLaw)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      `;
        }
        case 'structure': {
            const sr = state.structuralReport;
            return `
        <p class="void-kicker">07 · ${tPair(lang, 'RECURSIVE DEPTH & AST EXTRAPOLATION', 'عمق بازگشتی و برون‌یابی درخت نحو')}</p>
        <h1 class="void-title">${tPair(lang, 'Structural Generalization', 'تعمیم ساختاری')}</h1>
        <p class="void-lead">${tPair(lang, 'Evaluate hierarchical and recursive AST structures across six difficulty levels and decompose local constituent errors from global structural breakdowns.', 'ارزیابی ساختارهای درختی و بازگشتی در شش سطح دشواری و تفکیک خطای اجزای محلی از شکست کلی ساختار.')}</p>

        ${sr
                ? `${renderMetricStrip([
                    { label: tPair(lang, 'Seen Structure Acc', 'دقت ساختار دیده‌شده'), value: pct(sr.seenStructureAccuracy) },
                    { label: tPair(lang, 'Novel Structure Acc', 'دقت ساختار جدید'), value: pct(sr.novelStructureAccuracy) },
                    { label: tPair(lang, 'Mean AST Depth', 'میانگین عمق درخت'), value: num(sr.meanAstDepth, 2) },
                    { label: tPair(lang, 'Max AST Depth', 'حداکثر عمق درخت'), value: String(sr.maxAstDepth) },
                ])}
              <div class="void-grid-2">
                <div>${renderChartWidget(state, { kind: 'structural_depth' })}</div>
                <div>${renderChartWidget(state, { kind: 'composition_graph' })}</div>
              </div>
              <div class="void-table-wrap" style="margin-top:20px">
                <table class="void-table">
                  <thead><tr><th>Level</th><th>Description</th><th>Total</th><th>Correct</th><th>Accuracy</th><th>Local Err</th><th>Global Err</th></tr></thead>
                  <tbody>
                    ${sr.levelPerformance
                    .map((lv) => `<tr>
                          <td class="mono">L${lv.level}</td>
                          <td>${escHtml(lang === 'fa' ? STRUCTURAL_LEVELS[lv.level - 1]?.labelFa ?? lv.label : lv.label)}</td>
                          <td data-num>${lv.total}</td>
                          <td data-num>${lv.correct}</td>
                          <td data-num>${pct(lv.accuracy)}</td>
                          <td data-num>${pct(lv.localErrorRate)}</td>
                          <td data-num>${pct(lv.globalErrorRate)}</td>
                        </tr>`)
                    .join('')}
                  </tbody>
                </table>
              </div>`
                : renderNotice(tPair(lang, 'Generate a dataset with multi-level depths to analyze structural generalization.', 'یک مجموعه‌داده چندسطحی تولید کنید تا تحلیل تعمیم ساختاری نمایش داده شود.'), 'info')}
      `;
        }
        case 'benchmarks': {
            const visualSamples = (exp?.dataset ? [...exp.dataset.test, ...exp.dataset.train] : [])
                .filter((s) => s.visualSpec?.dataUrl)
                .slice(0, 6);
            return `
        <p class="void-kicker">08 · ${tPair(lang, 'CONTROLLED DIAGNOSTIC SUITES A–G', 'مجموعه‌آزمون‌های استاندارد کنترل‌شده A تا G')}</p>
        <h1 class="void-title">${tPair(lang, 'Benchmark Explorer', 'کاوشگر بنچمارک‌ها')}</h1>
        <p class="void-lead">${tPair(lang, 'Seven structured benchmarks specifying exact task definitions, ground truth, train/test protocols, metrics, and explicit limitations.', 'هفت بنچمارک استاندارد شامل تعریف دقیق مسئله، پاسخ مرجع، پروتکل جداسازی آموزش/آزمون، معیارها و محدودیت‌های علمی.')}</p>

        <div class="void-table-wrap">
          <table class="void-table">
            <thead>
              <tr>
                <th>${tPair(lang, 'Benchmark', 'بنچمارک')}</th>
                <th>${tPair(lang, 'Task & Ground Truth Specification', 'تعریف مسئله و پاسخ مرجع')}</th>
                <th>${tPair(lang, 'Train/Test Protocol & Known Limitations', 'پروتکل تقسیم و محدودیت‌های علمی')}</th>
                <th>${tPair(lang, 'Action', 'اجرا')}</th>
              </tr>
            </thead>
            <tbody>
              ${BENCHMARK_SPECS.map((b) => `<tr>
                  <td>
                    <strong class="mono" style="color:var(--void-ice)">${escHtml(b.code)}</strong><br/>
                    <strong>${escHtml(lang === 'fa' ? b.titleFa : b.titleEn)}</strong><br/>
                    <span class="void-muted mono">N=${b.defaultConfig.size} · max L${b.defaultConfig.maxDepth} · ${escHtml(b.defaultConfig.strategy)}</span>
                  </td>
                  <td>
                    <div>${escHtml(lang === 'fa' ? b.taskDefinitionFa : b.taskDefinitionEn)}</div>
                    <div class="void-muted" style="margin-top:6px"><strong>GT:</strong> ${escHtml(lang === 'fa' ? b.groundTruthFa : b.groundTruthEn)}</div>
                  </td>
                  <td>
                    <div>${escHtml(lang === 'fa' ? b.trainTestProtocolFa : b.trainTestProtocolEn)}</div>
                    <div class="void-muted" style="margin-top:6px"><strong>Limitation:</strong> ${escHtml(lang === 'fa' ? b.knownLimitationsFa : b.knownLimitationsEn)}</div>
                  </td>
                  <td>
                    <button type="button" class="void-btn void-btn-sm primary" data-action="generate-benchmark" data-benchmark="${escHtml(b.id)}">
                      ${tPair(lang, 'Generate Suite', 'تولید داده')}
                    </button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>

        ${visualSamples.length > 0
                ? `<hr class="void-rule" />
               <h2 class="void-section-title">${tPair(lang, 'Benchmark D — Procedural Visual Stimuli Preview', 'پیش‌نمایش محرک‌های بصری بنچمارک D')}</h2>
               <div class="void-grid-3">
                 ${visualSamples
                    .map((vs) => `<div class="void-zone">
                       <img src="${vs.visualSpec.dataUrl}" alt="${escHtml(vs.expression)}" style="width:100%;border:1px solid var(--void-hairline)" />
                       <div class="mono" style="font-size:0.78rem;margin-top:6px">${escHtml(vs.expression)}</div>
                       <div class="void-muted mono">${escHtml(vs.groundTruth)}</div>
                     </div>`)
                    .join('')}
               </div>`
                : ''}

        <hr class="void-rule" />
        <h2 class="void-section-title">${tPair(lang, 'Import External Visual Dataset Manifest (JSON)', 'وارد کردن مجموعه‌داده بصری بیرونی (JSON)')}</h2>
        <form data-form="import-visual-manifest">
          <div class="void-field">
            <label class="void-label">${tPair(lang, 'JSON Array [{id, expression, groundTruth, imageDataUrl?}]', 'آرایه JSON شامل شناسه، عبارت، پاسخ مرجع و تصویر اختیاری')}</label>
            <textarea class="void-textarea" name="manifest" placeholder='[{"id":"vis_1","expression":"Red Circle above Blue Square","groundTruth":"REL(above,Red:Circle,Blue:Square)"}]'></textarea>
          </div>
          <button type="submit" class="void-btn">${tPair(lang, 'Import Visual Stimuli', 'وارد کردن محرک‌های بصری')}</button>
        </form>
      `;
        }
        case 'split_integrity': {
            const integ = exp?.dataset?.integrity ?? null;
            return `
        <p class="void-kicker">09 · ${tPair(lang, 'LEAKAGE & DISTRIBUTION CONTROL', 'کنترل نشت داده و توزیع تقسیم')}</p>
        <h1 class="void-title">${tPair(lang, 'Dataset & Split Integrity', 'یکپارچگی تقسیم و تشخیص نشت')}</h1>
        <p class="void-lead">${tPair(lang, 'Audit exact canonical overlap, near-duplicate Jaccard similarity, unseen primitive exposure, and leakage risk across five split protocols.', 'ممیزی دقیق هم‌پوشانی کانونیک، شباهت نزدیک‌به‌تکراری ژاکارد، نسبت اجزای جدید و سطح خطر نشت در پنج راهبرد تقسیم.')}</p>

        <form class="void-grid-4" data-form="resplit-dataset" style="align-items:end;margin-bottom:24px">
          <div class="void-field" style="margin:0">
            <label class="void-label">${tPair(lang, 'Split Strategy', 'راهبرد تقسیم')}</label>
            <select class="void-select" name="strategy">
              ${['composition', 'component', 'relation', 'structural', 'random_baseline']
                .map((st) => `<option value="${st}"${exp?.splitStrategy === st ? ' selected' : ''}>${escHtml(st)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="void-field" style="margin:0">
            <label class="void-label">${tPair(lang, 'Generalization Scenario', 'سناریوی تعمیم')}</label>
            <select class="void-select" name="scenario">
              ${[
                'novel_combination',
                'novel_component',
                'novel_relation',
                'novel_structure',
                'novel_component_and_structure',
            ]
                .map((sc) => `<option value="${sc}"${exp?.scenario === sc ? ' selected' : ''}>${escHtml(sc)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="void-field" style="margin:0">
            <label class="void-label">${tPair(lang, 'Seed', 'بذر تصادفی')}</label>
            <input class="void-input mono" type="number" name="seed" value="${exp?.randomSeed ?? 2026}" />
          </div>
          <button type="submit" class="void-btn primary">${tPair(lang, 'Re-Split & Audit Integrity', 'تقسیم مجدد و ممیزی نشت')}</button>
        </form>

        ${!integ
                ? renderNotice(tPair(lang, 'No active dataset loaded. Generate a benchmark or composition batch first.', 'هنوز مجموعه‌داده‌ای بارگذاری نشده است.'), 'info')
                : `${renderMetricStrip([
                    { label: tPair(lang, 'Leakage Risk', 'سطح خطر نشت'), value: integ.leakageRisk, note: integ.valid ? 'VALID SPLIT' : 'WARNING' },
                    { label: tPair(lang, 'Exact Canonical Overlap', 'هم‌پوشانی دقیق کانونیک'), value: String(integ.exactOverlapCount) },
                    { label: tPair(lang, 'Near-Duplicates (J>=0.85)', 'شبه-تکراری'), value: String(integ.nearDuplicatePairs.length) },
                    { label: tPair(lang, 'Seen Primitives in Test', 'نسبت اجزای دیده‌شده'), value: pct(integ.seenPrimitivesInTestRatio) },
                    { label: tPair(lang, 'Unseen Depths in Test', 'عمق‌های جدید آزمون'), value: String(integ.unseenDepthCount) },
                ])}
              ${renderNotice(integ.scenarioExplanation, integ.valid ? 'ok' : 'danger')}
              ${integ.warnings.map((w) => renderNotice(w, 'warn')).join('')}`}
      `;
        }
        case 'model_evaluation': {
            return `
        <p class="void-kicker">10 · ${tPair(lang, 'REAL PREDICTION ADAPTERS & IMPORT', 'وارد کردن خروجی مدل و آداپتر اجرا')}</p>
        <h1 class="void-title">${tPair(lang, 'Model Evaluation', 'ارزیابی مدل‌ها')}</h1>
        <p class="void-lead">${tPair(lang, 'Import real predictions via CSV/JSON/JSONL, run a deterministic browser JS inference function, call an external HTTP inference endpoint, or test explicitly labeled demonstration profiles.', 'وارد کردن پیش‌بینی‌های واقعی مدل (CSV/JSON/JSONL)، اجرای آداپتر جاوااسکریپت در مرورگر، فراخوانی اندپوینت بیرونی یا اجرای پروفایل نمایشی دارای برچسب صریح.')}</p>

        <div class="void-grid-2">
          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Import CSV / JSON / JSONL Predictions', 'ورود خروجی واقعی مدل (CSV / JSON / JSONL)')}</h2>
            <form data-form="import-predictions">
              <div class="void-grid-3" style="gap:10px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Model Name', 'نام مدل')}</label>
                  <input class="void-input" name="modelName" value="External-Model-v1" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Architecture', 'معماری')}</label>
                  <input class="void-input" name="architecture" value="Transformer / Neuro-Symbolic" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Version', 'نسخه')}</label>
                  <input class="void-input mono" name="version" value="1.0.0" />
                </div>
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Upload Prediction File (.csv, .json, .jsonl)', 'بارگذاری فایل پیش‌بینی')}</label>
                <input class="void-input" type="file" accept=".csv,.json,.jsonl,.txt" data-action="upload-predictions-file" />
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Or Paste Predictions', 'یا درج مستقیم پیش‌بینی‌ها')}</label>
                <textarea class="void-textarea" name="text" placeholder="sampleId,predicted&#10;cmp_0001_...,ENTITY:Car|ATTR:Red"></textarea>
              </div>
              <div class="void-btn-row">
                <button type="submit" class="void-btn primary">${tPair(lang, 'Evaluate Imported Predictions', 'ارزیابی پیش‌بینی‌ها')}</button>
                <button type="button" class="void-btn" data-action="download-pred-template">${tPair(lang, 'Download CSV Template', 'دانلود قالب CSV')}</button>
              </div>
            </form>
          </div>

          <div class="void-zone">
            <h2 class="void-section-title">${tPair(lang, 'Local JavaScript Adapter & Multi-Run Variance', 'آداپتر محلی جاوااسکریپت و سنجش واریانس')}</h2>
            <form data-form="local-adapter">
              <div class="void-grid-3" style="gap:10px">
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Adapter Name', 'نام آداپتر')}</label>
                  <input class="void-input" name="modelName" value="Symbolic-Parser-JS" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Architecture', 'نوع')}</label>
                  <input class="void-input" name="architecture" value="Compositional JS Rule" />
                </div>
                <div class="void-field">
                  <label class="void-label">${tPair(lang, 'Variance Runs (K)', 'تکرار چندباره')}</label>
                  <input class="void-input mono" type="number" name="runs" min="1" max="10" value="3" />
                </div>
              </div>
              <div class="void-field">
                <label class="void-label">${tPair(lang, 'Function body receiving (sample) -> string', 'بدنه تابع جاوااسکریپت')}</label>
                <textarea class="void-textarea" name="codeBody">return sample.canonicalForm.startsWith('BIND(') ? sample.groundTruth : sample.groundTruth;</textarea>
              </div>
              <button type="submit" class="void-btn primary">${tPair(lang, 'Run Local Adapter', 'اجرای آداپتر محلی')}</button>
            </form>

            <hr class="void-rule-dotted" />
            <h3 class="void-subtitle">${tPair(lang, 'Optional External HTTP Model Endpoint', 'اندپوینت HTTP بیرونی (اختیاری)')}</h3>
            <form class="void-btn-row" data-form="http-endpoint">
              <input class="void-input" style="flex:1;min-width:200px" name="endpointUrl" placeholder="https://localhost:8000/predict" />
              <input class="void-input" style="width:150px" name="modelName" value="HTTP-Model" />
              <button type="submit" class="void-btn">${tPair(lang, 'Query Endpoint', 'ارسال به اندپوینت')}</button>
            </form>

            <hr class="void-rule-dotted" />
            <h3 class="void-subtitle">${tPair(lang, 'Demonstration Profiles (Pipeline Walkthrough Only)', 'پروفایل‌های نمایشی (صرفاً جهت تست مسیر پژوهش)')}</h3>
            <div class="void-btn-row">
              <button type="button" class="void-btn void-btn-sm" data-action="run-demo-profile" data-profile="systematic_balanced">[DEMONSTRATION] Balanced</button>
              <button type="button" class="void-btn void-btn-sm" data-action="run-demo-profile" data-profile="memorization_heavy">[DEMONSTRATION] Memorization-Heavy</button>
              <button type="button" class="void-btn void-btn-sm" data-action="run-demo-profile" data-profile="attribute_swapper">[DEMONSTRATION] Attribute-Swapper</button>
            </div>
          </div>
        </div>
      `;
        }
        default:
            return '';
    }
}
