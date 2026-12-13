import { appStore } from './core-appState.js';
import { ALL_CHARTS, exportSvgAsPngDataUrl, renderScientificChartSvg, } from './engines-visualization.js';
import { downloadDataUrl, downloadTextFile, escHtml, tPair } from './ui-helpers.js';
export function renderChartWidget(state, options) {
    const exp = appStore.getActiveExperiment();
    const lang = state.lang;
    const allSamples = exp?.dataset ? [...exp.dataset.train, ...exp.dataset.test] : state.customSamples;
    const focusSample = allSamples.find((s) => s.id === state.focusSampleId) ??
        allSamples[0] ??
        null;
    const rendered = renderScientificChartSvg({
        kind: options.kind,
        lang,
        evaluations: exp?.evaluations ?? [],
        bindingReport: state.bindingReport,
        relationReport: state.relationReport,
        structuralReport: state.structuralReport,
        focusSample,
        maxDepthFilter: state.maxDepthFilter,
    });
    const selectorHtml = options.allowSelector
        ? `<div class="void-field" style="min-width:260px;margin:0">
        <label class="void-label">${tPair(lang, 'Chart Type (12 Views)', 'انتخاب نمودار علمی (۱۲ نما)')}</label>
        <select class="void-select" data-action="select-chart-kind">
          ${ALL_CHARTS.map((c) => `<option value="${escHtml(c.id)}"${c.id === options.kind ? ' selected' : ''}>${escHtml(lang === 'fa' ? c.titleFa : c.titleEn)}</option>`).join('')}
        </select>
      </div>`
        : '';
    const depthFilterHtml = options.showFilters
        ? `<div class="void-field" style="min-width:150px;margin:0">
        <label class="void-label">${tPair(lang, 'Max Complexity Depth', 'حداکثر عمق پیچیدگی')}</label>
        <select class="void-select" data-action="filter-chart-depth">
          ${[1, 2, 3, 4, 5, 6]
            .map((d) => `<option value="${d}"${d === state.maxDepthFilter ? ' selected' : ''}>L${d}</option>`)
            .join('')}
        </select>
      </div>`
        : '';
    const sampleSelectorHtml = options.kind === 'composition_graph' && allSamples.length > 0
        ? `<div class="void-field" style="min-width:260px;margin:0">
          <label class="void-label">${tPair(lang, 'Inspect Composition Sample AST', 'نمونه برای نمایش گراف ساختار')}</label>
          <select class="void-select" data-action="select-focus-sample">
            ${allSamples
            .slice(0, 40)
            .map((s) => `<option value="${escHtml(s.id)}"${s.id === focusSample?.id ? ' selected' : ''}>[${escHtml(s.id)}] L${s.depth} · ${escHtml(s.expression)}</option>`)
            .join('')}
          </select>
        </div>`
        : '';
    return `<div class="void-chart-widget" data-chart-kind="${escHtml(options.kind)}">
    <div class="void-btn-row" style="justify-content:space-between;align-items:flex-end;margin-bottom:12px">
      <div class="void-btn-row" style="align-items:flex-end">${selectorHtml}${depthFilterHtml}${sampleSelectorHtml}</div>
      <div class="void-btn-row">
        <button type="button" class="void-btn void-btn-sm" data-action="export-chart-svg" data-kind="${escHtml(options.kind)}">${tPair(lang, 'Export SVG', 'خروجی SVG')}</button>
        <button type="button" class="void-btn void-btn-sm" data-action="export-chart-png" data-kind="${escHtml(options.kind)}">${tPair(lang, 'Export PNG', 'خروجی PNG')}</button>
        <button type="button" class="void-btn void-btn-sm" data-action="export-chart-csv" data-kind="${escHtml(options.kind)}">${tPair(lang, 'Export CSV', 'خروجی CSV')}</button>
      </div>
    </div>
    <div class="void-chart-frame">
      ${rendered.svg}
      <div class="void-muted tabular" data-role="chart-hover-readout" style="margin-top:8px;min-height:20px">
        ${tPair(lang, 'Hover over points, bars, or cells to inspect exact empirical values.', 'برای مشاهده مقادیر دقیق، نشانگر را روی نقاط یا ستون‌های نمودار ببرید.')}
      </div>
    </div>
  </div>`;
}
export async function handleChartExportAction(action, kind, state) {
    const exp = appStore.getActiveExperiment();
    const allSamples = exp?.dataset ? [...exp.dataset.train, ...exp.dataset.test] : state.customSamples;
    const focusSample = allSamples.find((s) => s.id === state.focusSampleId) ?? allSamples[0] ?? null;
    const { svg, csvRows } = renderScientificChartSvg({
        kind,
        lang: state.lang,
        evaluations: exp?.evaluations ?? [],
        bindingReport: state.bindingReport,
        relationReport: state.relationReport,
        structuralReport: state.structuralReport,
        focusSample,
        maxDepthFilter: state.maxDepthFilter,
    });
    if (action === 'export-chart-svg') {
        downloadTextFile(`cgl_${kind}.svg`, svg, 'image/svg+xml;charset=utf-8');
    }
    else if (action === 'export-chart-csv') {
        downloadTextFile(`cgl_${kind}.csv`, csvRows.join('\n') || 'no_data', 'text/csv;charset=utf-8');
    }
    else if (action === 'export-chart-png') {
        const pngUrl = await exportSvgAsPngDataUrl(svg);
        downloadDataUrl(`cgl_${kind}.png`, pngUrl);
    }
}
