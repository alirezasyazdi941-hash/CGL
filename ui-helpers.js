export function escHtml(str) {
    const s = String(str ?? '');
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}
export function tPair(lang, en, fa) {
    return lang === 'fa' ? fa : en;
}
export function pct(v, digits = 1) {
    if (v === null || v === undefined || Number.isNaN(v))
        return '—';
    return `${(v * 100).toFixed(digits)}%`;
}
export function num(v, digits = 3) {
    if (v === null || v === undefined || Number.isNaN(v))
        return '—';
    return v.toFixed(digits);
}
export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadDataUrl(filename, dataUrl) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
}
export function renderAstText(node, indent = 0) {
    const pad = '  '.repeat(indent);
    const line = `${pad}[${node.kind}] ${node.label}`;
    if (!node.children || node.children.length === 0)
        return line;
    return [line, ...node.children.map((c) => renderAstText(c, indent + 1))].join('\n');
}
export function renderMetricStrip(items) {
    return `<div class="void-metric-strip">${items
        .map((it) => `<div class="void-metric-item">
        <span class="void-metric-label">${escHtml(it.label)}</span>
        <span class="void-metric-value">${escHtml(it.value)}</span>
        ${it.note ? `<span class="void-metric-note">${escHtml(it.note)}</span>` : ''}
      </div>`)
        .join('')}</div>`;
}
export function renderNotice(text, tone = 'info') {
    const cls = tone === 'info' ? 'void-notice' : `void-notice ${tone}`;
    return `<div class="${cls}">${escHtml(text)}</div>`;
}
