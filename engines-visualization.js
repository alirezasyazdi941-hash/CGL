import { bootstrapConfidenceInterval } from './engines-statistics.js';
export const ALL_CHARTS = [
    { id: 'compositional_accuracy_curve', titleEn: '01. Compositional Accuracy Curve', titleFa: '۰۱. منحنی دقت ترکیبی' },
    { id: 'seen_vs_unseen', titleEn: '02. Seen vs Unseen Performance', titleFa: '۰۲. عملکرد داده‌های دیده‌شده در برابر جدید' },
    { id: 'complexity_vs_accuracy', titleEn: '03. Complexity vs Accuracy', titleFa: '۰۳. پیچیدگی در برابر دقت' },
    { id: 'generalization_gap', titleEn: '04. Generalization Gap', titleFa: '۰۴. شکاف تعمیم' },
    { id: 'attribute_binding_heatmap', titleEn: '05. Attribute Binding Heatmap', titleFa: '۰۵. نقشه حرارتی اتصال ویژگی' },
    { id: 'relation_transfer_matrix', titleEn: '06. Relation Transfer Matrix', titleFa: '۰۶. ماتریس انتقال رابطه' },
    { id: 'structural_depth', titleEn: '07. Structural Depth Performance', titleFa: '۰۷. عملکرد در سطوح عمق ساختاری' },
    { id: 'confusion_matrix', titleEn: '08. Confusion Matrix', titleFa: '۰۸. ماتریس درهم‌ریختگی' },
    { id: 'error_distribution', titleEn: '09. Error Distribution', titleFa: '۰۹. توزیع دسته‌بندی خطاها' },
    { id: 'model_comparison', titleEn: '10. Model Comparison Plot', titleFa: '۱۰. نمودار مقایسه مدل‌ها' },
    { id: 'confidence_interval', titleEn: '11. Confidence Interval Plot', titleFa: '۱۱. نمودار فاصله اطمینان بوت‌استرپ' },
    { id: 'composition_graph', titleEn: '12. Composition Graph Visualization', titleFa: '۱۲. تجسم گراف ساختار ترکیب' },
];
function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const SVG_W = 760;
const SVG_H = 340;
const PAD = { top: 38, right: 32, bottom: 54, left: 68 };
function wrapSvg(title, body, height = SVG_H) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${height}" class="void-chart-svg" style="background:#04070b;font-family:'IBM Plex Mono',monospace">
  <text x="${PAD.left}" y="22" fill="#E4F4FF" font-size="13" font-weight="500">${esc(title)}</text>
  ${body}
</svg>`;
}
function emptySvg(title, msg) {
    return wrapSvg(title, `<line x1="${PAD.left}" y1="${SVG_H / 2}" x2="${SVG_W - PAD.right}" y2="${SVG_H / 2}" stroke="rgba(143,216,255,0.18)" stroke-dasharray="3 4" />
     <text x="${SVG_W / 2}" y="${SVG_H / 2 - 12}" text-anchor="middle" fill="#62798A" font-size="12">${esc(msg)}</text>`);
}
function drawAxes(yTicks = [0, 0.25, 0.5, 0.75, 1]) {
    const plotW = SVG_W - PAD.left - PAD.right;
    const plotH = SVG_H - PAD.top - PAD.bottom;
    let out = `<line x1="${PAD.left}" y1="${PAD.top}" x2="${PAD.left}" y2="${PAD.top + plotH}" stroke="rgba(143,216,255,0.3)" />`;
    out += `<line x1="${PAD.left}" y1="${PAD.top + plotH}" x2="${PAD.left + plotW}" y2="${PAD.top + plotH}" stroke="rgba(143,216,255,0.3)" />`;
    for (const t of yTicks) {
        const y = PAD.top + plotH * (1 - t);
        out += `<line x1="${PAD.left}" y1="${y}" x2="${PAD.left + plotW}" y2="${y}" stroke="rgba(143,216,255,0.1)" stroke-dasharray="2 4" />`;
        out += `<text x="${PAD.left - 10}" y="${y + 4}" text-anchor="end" fill="#62798A" font-size="11">${Math.round(t * 100)}%</text>`;
    }
    return out;
}
export function renderScientificChartSvg(ctx) {
    const meta = ALL_CHARTS.find((c) => c.id === ctx.kind) ?? ALL_CHARTS[0];
    const title = ctx.lang === 'fa' ? meta.titleFa : meta.titleEn;
    const noDataMsg = ctx.lang === 'fa'
        ? 'برای ترسیم نمودار، ابتدا یک آزمایش و ارزیابی مدل اجرا کنید.'
        : 'Run an experiment and evaluate predictions to render live empirical data.';
    const ev0 = ctx.evaluations[0];
    const plotW = SVG_W - PAD.left - PAD.right;
    const plotH = SVG_H - PAD.top - PAD.bottom;
    const csvRows = [];
    if (ctx.kind === 'composition_graph') {
        const sample = ctx.focusSample;
        if (!sample) {
            return { svg: emptySvg(title, noDataMsg), csvRows: [] };
        }
        const levels = [];
        const queue = [
            { node: sample.ast, depth: 0 },
        ];
        while (queue.length > 0) {
            const cur = queue.shift();
            if (!levels[cur.depth])
                levels[cur.depth] = [];
            levels[cur.depth].push({ node: cur.node, px: cur.px, py: cur.py });
            if (cur.node.children) {
                for (const ch of cur.node.children) {
                    queue.push({ node: ch, depth: cur.depth + 1 });
                }
            }
        }
        const posNodes = [];
        const posById = new Map();
        const totalLvls = Math.max(1, levels.length);
        const layerH = (SVG_H - 90) / Math.max(1, totalLvls - 1 || 1);
        // Assign coordinates per depth
        for (let d = 0; d < levels.length; d++) {
            const row = levels[d];
            const stepX = (SVG_W - 80) / (row.length + 1);
            for (let i = 0; i < row.length; i++) {
                const x = 40 + stepX * (i + 1);
                const y = 60 + d * (totalLvls === 1 ? 0 : layerH);
                posById.set(row[i].node.id, { x, y });
                posNodes.push({ id: row[i].node.id, label: row[i].node.label, kind: row[i].node.kind, x, y });
            }
        }
        let edgesSvg = '';
        const walkEdges = (n) => {
            const p = posById.get(n.id);
            if (!p || !n.children)
                return;
            for (const ch of n.children) {
                const cPos = posById.get(ch.id);
                if (cPos) {
                    edgesSvg += `<line x1="${p.x}" y1="${p.y}" x2="${cPos.x}" y2="${cPos.y}" stroke="rgba(143,216,255,0.45)" stroke-width="1.2" />`;
                }
                walkEdges(ch);
            }
        };
        walkEdges(sample.ast);
        let nodesSvg = '';
        for (const pn of posNodes) {
            csvRows.push(`${pn.id},${pn.kind},"${pn.label}",${pn.x.toFixed(1)},${pn.y.toFixed(1)}`);
            nodesSvg += `<g class="cgl-chart-pt" data-tip="${esc(`${pn.kind}: ${pn.label}`)}">
        <rect x="${pn.x - 54}" y="${pn.y - 14}" width="108" height="28" fill="#0b1520" stroke="#8FD8FF" stroke-width="1" />
        <text x="${pn.x}" y="${pn.y + 4}" text-anchor="middle" fill="#E4F4FF" font-size="10">${esc(pn.label.length > 16 ? pn.label.slice(0, 15) + '…' : pn.label)}</text>
      </g>`;
        }
        return {
            svg: wrapSvg(`${title} · ${sample.id}`, edgesSvg + nodesSvg),
            csvRows: ['nodeId,kind,label,x,y', ...csvRows],
        };
    }
    if (!ev0) {
        return { svg: emptySvg(title, noDataMsg), csvRows: [] };
    }
    const maxD = ctx.maxDepthFilter ?? 6;
    const depthFiltered = ev0.byDepth.filter((d) => d.depth <= maxD);
    if (ctx.kind === 'compositional_accuracy_curve' || ctx.kind === 'complexity_vs_accuracy') {
        let body = drawAxes();
        const colors = ['#8FD8FF', '#E4F4FF', '#7CD4B2', '#E9C46A'];
        csvRows.push('model,depth,total,correct,accuracy');
        ctx.evaluations.forEach((ev, mIdx) => {
            const pts = ev.byDepth.filter((d) => d.depth <= maxD);
            if (pts.length === 0)
                return;
            const stroke = colors[mIdx % colors.length];
            const coords = pts.map((pt, idx) => {
                const x = PAD.left + (pts.length === 1 ? plotW / 2 : (idx / (pts.length - 1)) * plotW);
                const y = PAD.top + plotH * (1 - pt.accuracy);
                csvRows.push(`"${ev.model.name}",${pt.depth},${pt.total},${pt.correct},${pt.accuracy.toFixed(4)}`);
                return { x, y, pt };
            });
            const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
            body += `<polyline fill="none" stroke="${stroke}" stroke-width="2" ${mIdx > 0 ? 'stroke-dasharray="5 3"' : ''} points="${poly}" />`;
            for (const c of coords) {
                body += `<circle class="cgl-chart-pt" cx="${c.x}" cy="${c.y}" r="4.5" fill="#04070B" stroke="${stroke}" stroke-width="2" data-tip="${esc(`${ev.model.name} | L${c.pt.depth}: ${(c.pt.accuracy * 100).toFixed(1)}% (${c.pt.correct}/${c.pt.total})`)}" />`;
                if (mIdx === 0) {
                    body += `<text x="${c.x}" y="${PAD.top + plotH + 22}" text-anchor="middle" fill="#CDEBFF" font-size="11">L${c.pt.depth}</text>`;
                }
            }
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'seen_vs_unseen' || ctx.kind === 'generalization_gap') {
        let body = drawAxes();
        const groups = ctx.evaluations.slice(0, 5);
        const groupW = plotW / Math.max(1, groups.length);
        csvRows.push('model,seenAccuracy,unseenAccuracy,generalizationGap');
        groups.forEach((ev, idx) => {
            const cx = PAD.left + groupW * idx + groupW / 2;
            const seenH = plotH * ev.seenAccuracy;
            const unseenH = plotH * ev.unseenAccuracy;
            const gapH = plotH * Math.max(0, ev.generalizationGap);
            csvRows.push(`"${ev.model.name}",${ev.seenAccuracy.toFixed(4)},${ev.unseenAccuracy.toFixed(4)},${ev.generalizationGap.toFixed(4)}`);
            if (ctx.kind === 'seen_vs_unseen') {
                const bw = Math.min(34, groupW * 0.28);
                body += `<rect class="cgl-chart-pt" x="${cx - bw - 4}" y="${PAD.top + plotH - seenH}" width="${bw}" height="${seenH}" fill="rgba(143,216,255,0.28)" stroke="#8FD8FF" data-tip="${esc(`Seen: ${(ev.seenAccuracy * 100).toFixed(1)}%`)}" />`;
                body += `<rect class="cgl-chart-pt" x="${cx + 4}" y="${PAD.top + plotH - unseenH}" width="${bw}" height="${unseenH}" fill="rgba(228,244,255,0.78)" stroke="#E4F4FF" data-tip="${esc(`Novel/Unseen: ${(ev.unseenAccuracy * 100).toFixed(1)}%`)}" />`;
            }
            else {
                const bw = Math.min(48, groupW * 0.42);
                body += `<rect class="cgl-chart-pt" x="${cx - bw / 2}" y="${PAD.top + plotH - gapH}" width="${bw}" height="${gapH}" fill="rgba(233,196,106,0.35)" stroke="#E9C46A" data-tip="${esc(`Gap: ${(ev.generalizationGap * 100).toFixed(1)}%`)}" />`;
            }
            const shortName = ev.model.name.replace('[DEMONSTRATION] ', '').slice(0, 16);
            body += `<text x="${cx}" y="${PAD.top + plotH + 22}" text-anchor="middle" fill="#CDEBFF" font-size="10">${esc(shortName)}</text>`;
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'attribute_binding_heatmap') {
        const pairs = ctx.bindingReport?.confusionPairs ?? [];
        if (pairs.length === 0) {
            return {
                svg: emptySvg(title, 'No attribute-binding error pairs detected in active run (or binding report empty).'),
                csvRows: [],
            };
        }
        const attrs = Array.from(new Set(pairs.flatMap((p) => [p.expectedAttr, p.predictedAttr]))).slice(0, 6);
        const cell = Math.min(42, Math.floor(Math.min(plotW, plotH) / Math.max(1, attrs.length)));
        const maxCnt = Math.max(1, ...pairs.map((p) => p.count));
        let body = '';
        csvRows.push('expectedAttr,predictedAttr,count');
        attrs.forEach((ea, r) => {
            body += `<text x="${PAD.left + 32}" y="${PAD.top + r * cell + cell / 2 + 4}" text-anchor="end" fill="#CDEBFF" font-size="10">${esc(ea)}</text>`;
            attrs.forEach((pa, c) => {
                const found = pairs.find((p) => p.expectedAttr === ea && p.predictedAttr === pa)?.count ?? 0;
                const alpha = found > 0 ? 0.15 + 0.75 * (found / maxCnt) : 0.04;
                const x = PAD.left + 44 + c * cell;
                const y = PAD.top + r * cell;
                csvRows.push(`${ea},${pa},${found}`);
                body += `<rect class="cgl-chart-pt" x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" fill="rgba(143,216,255,${alpha.toFixed(2)})" stroke="rgba(143,216,255,0.22)" data-tip="${esc(`${ea} -> ${pa}: ${found}`)}" />`;
                if (found > 0) {
                    body += `<text x="${x + cell / 2 - 1}" y="${y + cell / 2 + 4}" text-anchor="middle" fill="#E4F4FF" font-size="10">${found}</text>`;
                }
                if (r === attrs.length - 1) {
                    body += `<text x="${x + cell / 2}" y="${PAD.top + attrs.length * cell + 16}" text-anchor="middle" fill="#62798A" font-size="10">${esc(pa)}</text>`;
                }
            });
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'relation_transfer_matrix') {
        const rels = (ctx.relationReport?.byRelation ?? []).filter((r) => r.total > 0);
        if (rels.length === 0) {
            return { svg: emptySvg(title, 'No relational predicates in active evaluation.'), csvRows: [] };
        }
        let body = drawAxes();
        const step = plotW / rels.length;
        csvRows.push('relation,total,correct,accuracy,reversalTested,reversalPassed');
        rels.forEach((r, i) => {
            const bw = Math.min(38, step * 0.6);
            const x = PAD.left + i * step + (step - bw) / 2;
            const h = plotH * r.accuracy;
            csvRows.push(`${r.relation},${r.total},${r.correct},${r.accuracy.toFixed(4)},${r.reversalTested},${r.reversalPassed}`);
            body += `<rect class="cgl-chart-pt" x="${x}" y="${PAD.top + plotH - h}" width="${bw}" height="${h}" fill="rgba(143,216,255,0.32)" stroke="#8FD8FF" data-tip="${esc(`${r.relation}: ${(r.accuracy * 100).toFixed(1)}% (${r.correct}/${r.total})`)}" />`;
            body += `<text x="${x + bw / 2}" y="${PAD.top + plotH + 18}" text-anchor="middle" fill="#CDEBFF" font-size="9">${esc(r.relation.split('_')[0])}</text>`;
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'structural_depth') {
        const lvls = (ctx.structuralReport?.levelPerformance ?? []).filter((l) => l.total > 0 && l.level <= maxD);
        const source = lvls.length > 0
            ? lvls
            : depthFiltered.map((d) => ({
                level: d.depth,
                total: d.total,
                correct: d.correct,
                accuracy: d.accuracy,
                localErrorRate: 0,
                globalErrorRate: 1 - d.accuracy,
            }));
        let body = drawAxes();
        const step = plotW / Math.max(1, source.length);
        csvRows.push('level,total,accuracy,localErrorRate,globalErrorRate');
        source.forEach((l, i) => {
            const bw = Math.min(44, step * 0.55);
            const x = PAD.left + i * step + (step - bw) / 2;
            const hAcc = plotH * l.accuracy;
            csvRows.push(`${l.level},${l.total},${l.accuracy.toFixed(4)},${l.localErrorRate.toFixed(4)},${l.globalErrorRate.toFixed(4)}`);
            body += `<rect class="cgl-chart-pt" x="${x}" y="${PAD.top + plotH - hAcc}" width="${bw}" height="${hAcc}" fill="rgba(143,216,255,0.35)" stroke="#8FD8FF" data-tip="${esc(`Level ${l.level}: Acc ${(l.accuracy * 100).toFixed(1)}% | LocalErr ${(l.localErrorRate * 100).toFixed(1)}% | GlobalErr ${(l.globalErrorRate * 100).toFixed(1)}%`)}" />`;
            body += `<text x="${x + bw / 2}" y="${PAD.top + plotH + 20}" text-anchor="middle" fill="#CDEBFF" font-size="11">L${l.level}</text>`;
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'confusion_matrix') {
        const cm = ev0.metrics.confusionMatrix;
        if (cm.labels.length === 0)
            return { svg: emptySvg(title, noDataMsg), csvRows: [] };
        const k = cm.labels.length;
        const cell = Math.min(34, Math.floor(plotH / k));
        const maxVal = Math.max(1, ...cm.matrix.flat());
        let body = '';
        csvRows.push('trueLabel,predLabel,count');
        for (let r = 0; r < k; r++) {
            const lbl = cm.labels[r].slice(0, 12);
            body += `<text x="${PAD.left + 38}" y="${PAD.top + r * cell + cell / 2 + 4}" text-anchor="end" fill="#62798A" font-size="9">${esc(lbl)}</text>`;
            for (let c = 0; c < k; c++) {
                const val = cm.matrix[r][c];
                csvRows.push(`"${cm.labels[r]}","${cm.labels[c]}",${val}`);
                const alpha = val > 0 ? 0.14 + 0.78 * (val / maxVal) : 0.03;
                const x = PAD.left + 46 + c * cell;
                const y = PAD.top + r * cell;
                body += `<rect class="cgl-chart-pt" x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" fill="rgba(143,216,255,${alpha.toFixed(2)})" stroke="rgba(143,216,255,0.2)" data-tip="${esc(`True: ${cm.labels[r]} | Pred: ${cm.labels[c]} | Count: ${val}`)}" />`;
                if (val > 0) {
                    body += `<text x="${x + cell / 2 - 1}" y="${y + cell / 2 + 3}" text-anchor="middle" fill="#E4F4FF" font-size="9">${val}</text>`;
                }
            }
        }
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'error_distribution') {
        const counts = new Map();
        for (const e of ev0.errors) {
            counts.set(e.category, (counts.get(e.category) ?? 0) + 1);
        }
        const entries = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
        if (entries.length === 0)
            return { svg: emptySvg(title, '0 errors recorded in active evaluation.'), csvRows: [] };
        const maxCnt = Math.max(1, ...entries.map((e) => e[1]));
        let body = '';
        const barH = Math.min(24, Math.floor(plotH / entries.length) - 4);
        csvRows.push('errorCategory,count');
        entries.forEach(([cat, cnt], idx) => {
            const y = PAD.top + idx * (barH + 8);
            const w = (cnt / maxCnt) * (plotW - 160);
            csvRows.push(`${cat},${cnt}`);
            body += `<text x="${PAD.left + 145}" y="${y + barH / 2 + 4}" text-anchor="end" fill="#CDEBFF" font-size="10">${esc(cat.replace(/_error$/, ''))}</text>`;
            body += `<rect class="cgl-chart-pt" x="${PAD.left + 155}" y="${y}" width="${Math.max(4, w)}" height="${barH}" fill="rgba(240,138,138,0.4)" stroke="#F08A8A" data-tip="${esc(`${cat}: ${cnt}`)}" />`;
            body += `<text x="${PAD.left + 163 + w}" y="${y + barH / 2 + 4}" fill="#E4F4FF" font-size="10">${cnt}</text>`;
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    if (ctx.kind === 'model_comparison') {
        let body = drawAxes();
        const step = plotW / Math.max(1, ctx.evaluations.length);
        csvRows.push('model,overallAccuracy,unseenAccuracy,macroF1');
        ctx.evaluations.forEach((ev, idx) => {
            const bw = Math.min(48, step * 0.45);
            const x = PAD.left + idx * step + (step - bw) / 2;
            const h = plotH * ev.overallAccuracy;
            csvRows.push(`"${ev.model.name}",${ev.overallAccuracy.toFixed(4)},${ev.unseenAccuracy.toFixed(4)},${ev.metrics.macroF1.toFixed(4)}`);
            body += `<rect class="cgl-chart-pt" x="${x}" y="${PAD.top + plotH - h}" width="${bw}" height="${h}" fill="rgba(143,216,255,0.34)" stroke="#8FD8FF" data-tip="${esc(`${ev.model.name}: Overall ${(ev.overallAccuracy * 100).toFixed(1)}% | Unseen ${(ev.unseenAccuracy * 100).toFixed(1)}%`)}" />`;
            body += `<text x="${x + bw / 2}" y="${PAD.top + plotH + 20}" text-anchor="middle" fill="#CDEBFF" font-size="10">${esc(ev.model.name.replace('[DEMONSTRATION] ', '').slice(0, 18))}</text>`;
        });
        return { svg: wrapSvg(title, body), csvRows };
    }
    // confidence_interval
    let body = drawAxes();
    const step = plotW / Math.max(1, ctx.evaluations.length);
    csvRows.push('model,estimate,ciLower,ciUpper,standardError');
    ctx.evaluations.forEach((ev, idx) => {
        const ci = bootstrapConfidenceInterval({ outcomes: ev.perSampleCorrect, resamples: 800, seed: 2026 });
        const cx = PAD.left + idx * step + step / 2;
        const yEst = PAD.top + plotH * (1 - ci.estimate);
        const yLo = PAD.top + plotH * (1 - ci.lower);
        const yHi = PAD.top + plotH * (1 - ci.upper);
        csvRows.push(`"${ev.model.name}",${ci.estimate.toFixed(4)},${ci.lower.toFixed(4)},${ci.upper.toFixed(4)},${ci.standardError.toFixed(4)}`);
        body += `<line x1="${cx}" y1="${yHi}" x2="${cx}" y2="${yLo}" stroke="#8FD8FF" stroke-width="2" />`;
        body += `<line x1="${cx - 10}" y1="${yHi}" x2="${cx + 10}" y2="${yHi}" stroke="#8FD8FF" stroke-width="1.5" />`;
        body += `<line x1="${cx - 10}" y1="${yLo}" x2="${cx + 10}" y2="${yLo}" stroke="#8FD8FF" stroke-width="1.5" />`;
        body += `<circle class="cgl-chart-pt" cx="${cx}" cy="${yEst}" r="5" fill="#E4F4FF" data-tip="${esc(`${ev.model.name}: ${(ci.estimate * 100).toFixed(1)}% [95% CI: ${(ci.lower * 100).toFixed(1)}% – ${(ci.upper * 100).toFixed(1)}%]`)}" />`;
        body += `<text x="${cx}" y="${PAD.top + plotH + 20}" text-anchor="middle" fill="#CDEBFF" font-size="10">${esc(ev.model.name.replace('[DEMONSTRATION] ', '').slice(0, 18))}</text>`;
    });
    return { svg: wrapSvg(title, body), csvRows };
}
export function exportSvgAsPngDataUrl(svgMarkup) {
    return new Promise((resolve, reject) => {
        const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = SVG_W * 2;
            canvas.height = SVG_H * 2;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                URL.revokeObjectURL(url);
                reject(new Error('Canvas 2D context unavailable'));
                return;
            }
            ctx.fillStyle = '#04070b';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = (err) => {
            URL.revokeObjectURL(url);
            reject(err);
        };
        img.src = url;
    });
}
