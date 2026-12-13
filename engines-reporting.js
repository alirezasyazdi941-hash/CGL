import { BENCHMARK_SPECS } from './engines-benchmarks.js';
import { ERROR_CATEGORY_LABELS, summarizeErrors } from './engines-errorAnalysis.js';
import { exportPredictionsToCsv } from './engines-modelAdapter.js';
import { generateSingleModelStatisticalReport } from './engines-statistics.js';
export function buildScientificReport(params) {
    const { experiment, bundle, lang } = params;
    const fa = lang === 'fa';
    const bench = BENCHMARK_SPECS.find((b) => b.id === experiment.benchmarkId);
    const evalRun = experiment.evaluations[0];
    const stats = evalRun
        ? generateSingleModelStatisticalReport(evalRun)
        : null;
    const errSummary = evalRun ? summarizeErrors(evalRun.errors) : null;
    const demoDisclaimer = experiment.isDemonstration || evalRun?.isDemonstration
        ? fa
            ? '[توجه علمی: این گزارش بر اساس داده‌ها یا پیش‌بینی‌های نمونه (DEMONSTRATION) تولید شده و بیانگر عملکرد واقعی یک مدل بیرونی نیست.]'
            : '[EPISTEMIC NOTICE: This report includes DEMONSTRATION predictions and illustrates evaluation mechanics rather than external model claims.]'
        : '';
    const pct = (v) => `${(v * 100).toFixed(2)}%`;
    const sections = [
        {
            number: 1,
            title: fa ? 'عنوان پژوهش' : 'Title',
            content: `${experiment.name} — CGL Research Instrument No. 02 (${experiment.id})`,
        },
        {
            number: 2,
            title: fa ? 'چکیده' : 'Abstract',
            content: `${demoDisclaimer}\n${fa
                ? `این گزارش ارزیابی تجربی تعمیم ترکیبی را در آزمایش «${experiment.name}» مستند می‌کند. مجموعه‌داده با بذر تصادفی ${experiment.randomSeed} و راهبرد تقسیم ${experiment.splitStrategy} ساخته شده است.`
                : `This report documents an empirical evaluation of compositional generalization under experiment "${experiment.name}". The dataset was generated with deterministic seed ${experiment.randomSeed} under split strategy "${experiment.splitStrategy}".`}`,
        },
        {
            number: 3,
            title: fa ? 'پرسش پژوهش' : 'Research Question',
            content: experiment.researchQuestion ||
                (fa
                    ? 'آیا مدل مورد ارزیابی می‌تواند اجزای پایه آموخته‌شده را در ترکیب‌ها و ساختارهای مشاهده‌نشده بدون اتکا به حفظ سطحی ترکیب کند؟'
                    : 'Can the evaluated system systematically recombine learned primitives into unseen compositions and deeper structures without relying on surface memorization?'),
        },
        {
            number: 4,
            title: fa ? 'فرضیه‌های آزمایشی' : 'Experimental Hypotheses',
            content: experiment.hypothesis ||
                (fa
                    ? 'H0: دقت مدل روی ترکیب‌های جدید تفاوت معناداری با حد تصادفی یا خط پایه ندارد؛ H1: مدل عملکرد پایدار و تعمیم معنادار در ترکیب‌های دیده‌نشده نشان می‌دهد.'
                    : 'H0: Novel-composition accuracy shows no systematic generalization advantage; H1: Model preserves accuracy across unseen combinations under controlled split integrity.'),
        },
        {
            number: 5,
            title: fa ? 'روش‌شناسی' : 'Methodology',
            content: fa
                ? `موتور تولید ترکیب (${bundle.engineVersion}) با مولد شبه-تصادفی قطعی (${bundle.prngAlgorithm}) و کنترل نشت داده (${experiment.scenario}) اعمال شد.`
                : `Controlled composition synthesis (${bundle.engineVersion}) using deterministic PRNG (${bundle.prngAlgorithm}) and leakage-audited split scenario (${experiment.scenario}).`,
        },
        {
            number: 6,
            title: fa ? 'توصیف مجموعه‌داده' : 'Dataset Description',
            content: experiment.dataset
                ? fa
                    ? `بنچمارک: ${bench?.titleFa ?? experiment.benchmarkId} · آموزش: ${experiment.dataset.train.length} نمونه · آزمون: ${experiment.dataset.test.length} نمونه · وضعیت نشت: ${experiment.dataset.integrity.leakageRisk} · هش: ${experiment.datasetHash}`
                    : `Benchmark: ${bench?.titleEn ?? experiment.benchmarkId} · Train: ${experiment.dataset.train.length} · Test: ${experiment.dataset.test.length} · Leakage Risk: ${experiment.dataset.integrity.leakageRisk} · Hash: ${experiment.datasetHash}`
                : 'No dataset generated yet.',
        },
        {
            number: 7,
            title: fa ? 'پیکربندی مدل' : 'Model Configuration',
            content: evalRun
                ? `Name: ${evalRun.model.name} | Version: ${evalRun.model.version} | Architecture: ${evalRun.model.architecture} | Parameters: ${evalRun.model.parameterCount} | Temp: ${evalRun.model.temperature} | Demo: ${evalRun.isDemonstration}`
                : fa
                    ? 'هنوز هیچ پیش‌بینی مدلی برای این آزمایش ثبت نشده است.'
                    : 'No model predictions have been evaluated in this experiment yet.',
        },
        {
            number: 8,
            title: fa ? 'پروتکل ارزیابی' : 'Evaluation Protocol',
            content: `Protocol: ${experiment.protocolVersion} | Matching: Normalized canonical exact structural/semantic match | Split Strategy: ${experiment.splitStrategy} | Scenario: ${experiment.scenario}`,
        },
        {
            number: 9,
            title: fa ? 'نتایج کمی' : 'Quantitative Results',
            content: evalRun
                ? [
                    `Overall Accuracy: ${pct(evalRun.overallAccuracy)}`,
                    `Seen Accuracy: ${pct(evalRun.seenAccuracy)}`,
                    `Novel (Unseen) Accuracy: ${pct(evalRun.unseenAccuracy)}`,
                    `Generalization Gap: ${pct(evalRun.generalizationGap)}`,
                    `Complexity-Adjusted Accuracy (Proposed): ${pct(evalRun.complexityAdjustedAccuracy)}`,
                    `Macro F1: ${pct(evalRun.metrics.macroF1)} | Balanced Accuracy: ${pct(evalRun.metrics.balancedAccuracy)}`,
                ].join('\n')
                : 'Pending model predictions.',
        },
        {
            number: 10,
            title: fa ? 'تحلیل آماری' : 'Statistical Analysis',
            content: stats
                ? [
                    `Unit of Analysis: ${stats.unitOfAnalysis}`,
                    `Null Hypothesis: ${stats.nullHypothesis}`,
                    `95% Percentile Bootstrap CI (B=${stats.bootstrapCI.resamples}): [${pct(stats.bootstrapCI.lower)}, ${pct(stats.bootstrapCI.upper)}] (SE=${stats.bootstrapCI.standardError.toFixed(4)})`,
                    `Cohen's h vs 0.50: ${stats.cohensH?.toFixed(4) ?? 'N/A'}`,
                    `Assumptions Satisfied: ${stats.assumptionsSatisfied ? 'Yes' : 'Caution'} — ${stats.assumptionNotes.join(' ')}`,
                    `Practical vs Statistical Significance: ${stats.practicalSignificanceNote}`,
                ].join('\n')
                : 'No statistical run available.',
        },
        {
            number: 11,
            title: fa ? 'تحلیل خطا' : 'Error Analysis',
            content: errSummary
                ? `Total Errors: ${errSummary.totalErrors}\n` +
                    errSummary.byCategory
                        .map((c) => `- ${fa ? ERROR_CATEGORY_LABELS[c.category].fa : ERROR_CATEGORY_LABELS[c.category].en}: ${c.count} (${pct(c.ratio)})`)
                        .join('\n')
                : 'No errors recorded.',
        },
        {
            number: 12,
            title: fa ? 'بحث علمی' : 'Discussion',
            content: evalRun
                ? fa
                    ? `فاصله تعمیم (${pct(evalRun.generalizationGap)}) نشان‌دهنده تفاوت عملکرد میان ترکیب‌های دیده‌شده و جدید است. مطابق اصل بنیادین CGL، دقت بالا به‌تنهایی اثبات‌کننده «فهم» انسانی نیست و باید در کنار خطاهای اتصال ویژگی و عمق ساختاری تفسیر شود.`
                    : `Observed generalization gap (${pct(evalRun.generalizationGap)}) quantifies performance shift between seen and novel combinations. Per CGL epistemic principles, accuracy alone never proves human-like understanding and must be interpreted alongside attribute-binding errors and depth sensitivity.`
                : 'Awaiting evaluation data before empirical discussion.',
        },
        {
            number: 13,
            title: fa ? 'محدودیت‌ها' : 'Limitations',
            content: bench
                ? `${fa ? bench.knownLimitationsFa : bench.knownLimitationsEn}\n${experiment.datasetSize <= 100
                    ? fa
                        ? 'حجم نمونه فعلی برای استنتاج تعمیم‌یافته عمومی کوچک است و نباید به‌تنهایی ملاک نهایی پژوهش قرار گیرد.'
                        : 'Current sample count is small/illustrative and should not be treated as sufficient statistical power for broad claims.'
                    : ''}`
                : 'Synthetic controlled vocabulary limitations apply.',
        },
        {
            number: 14,
            title: fa ? 'اطلاعات بازتولیدپذیری' : 'Reproducibility Information',
            content: [
                `Engine Version: ${bundle.engineVersion}`,
                `Seed: ${experiment.randomSeed} (${bundle.prngAlgorithm})`,
                `Config SHA-256: ${bundle.hashes.configSha256}`,
                `Dataset SHA-256: ${bundle.hashes.datasetSha256}`,
                `Predictions SHA-256: ${bundle.hashes.predictionsSha256}`,
                `Bundle SHA-256: ${bundle.hashes.bundleSha256}`,
            ].join('\n'),
        },
        {
            number: 15,
            title: fa ? 'منابع' : 'References',
            content: [
                '1. Lake, B., & Baroni, M. (2018). Generalization without systematicity: On the compositional skills of sequence-to-sequence recurrent networks. ICML / PMLR 80.',
                '2. Keysers, D., et al. (2020). Measuring Compositional Generalization: A Comprehensive Method on Realistic Data. ICLR.',
                '3. Kim, N., & Linzen, T. (2020). COGS: A Compositional Generalization Challenge Based on Semantic Interpretation. EMNLP.',
                '4. Johnson, J., et al. (2017). CLEVR: A Diagnostic Dataset for Compositional Language and Elementary Visual Reasoning. CVPR.',
                '5. Bahdanau, D., et al. (2019). Systematic Generalization: What Is Required and Can It Be Learned? ICLR.',
            ].join('\n'),
        },
    ];
    return {
        sections,
        generatedAt: new Date().toISOString(),
        isDemonstration: Boolean(experiment.isDemonstration || evalRun?.isDemonstration),
    };
}
export function exportReportMarkdown(doc) {
    return doc.sections.map((s) => `## ${s.number}. ${s.title}\n\n${s.content}`).join('\n\n---\n\n');
}
export function exportReportHtml(doc, lang) {
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const dir = lang === 'fa' ? 'rtl' : 'ltr';
    return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head><meta charset="utf-8"><title>${esc(doc.sections[0]?.content ?? 'CGL Report')}</title>
<style>body{font-family:system-ui,sans-serif;background:#04070b;color:#e4f4ff;max-width:860px;margin:40px auto;padding:0 24px;line-height:1.7}h1,h2{color:#8fd8ff;border-bottom:1px solid rgba(143,216,255,0.2);padding-bottom:6px}pre{background:#0b131c;padding:12px;border:1px solid rgba(143,216,255,0.2);white-space:pre-wrap}</style>
</head><body>
${doc.sections.map((s) => `<section><h2>${s.number}. ${esc(s.title)}</h2><pre>${esc(s.content)}</pre></section>`).join('\n')}
</body></html>`;
}
export function exportDatasetJsonl(experiment) {
    if (!experiment.dataset)
        return '';
    const all = [...experiment.dataset.train, ...experiment.dataset.test];
    return all.map((s) => JSON.stringify(s)).join('\n');
}
export function exportExperimentCsv(experiment) {
    if (!experiment.dataset)
        return '';
    const all = [...experiment.dataset.train, ...experiment.dataset.test];
    const preds = experiment.evaluations[0]?.predictions ?? [];
    return exportPredictionsToCsv(all, preds);
}
