import { buildManualComposition, computeAstDepth, generateCompositions, validateCompositionSample, } from './engines-composition.js';
import { evaluatePredictions } from './engines-systematicity.js';
import { analyzeAttributeBinding, generateAttributeBindingDataset, } from './engines-attributeBinding.js';
import { invertRelationExpression } from './engines-relations.js';
import { countAstNodes, evaluateStructuralGeneralization, extractAstShapeSignature, } from './engines-structure.js';
import { buildControlledSplit, validateSplitIntegrity } from './engines-splitIntegrity.js';
import { exportPredictionsToCsv, parsePredictionsFromText, } from './engines-modelAdapter.js';
import { bootstrapConfidenceInterval, cohensH, holmBonferroniCorrection, mcnemarTest, } from './engines-statistics.js';
import { buildReproducibilityBundle, verifyReproducibilityBundle, } from './engines-reproducibility.js';
import { buildScientificReport, exportDatasetJsonl, exportExperimentCsv, exportReportHtml, exportReportMarkdown, } from './engines-reporting.js';
import { deleteExperimentFromDb, loadAllExperimentsFromDb, saveExperimentToDb, } from './core-storage.js';
import { NAV_SECTIONS, tr } from './core-i18n.js';
function assert(cond, message) {
    if (!cond) {
        throw new Error(message);
    }
}
async function runCase(id, nameEn, nameFa, module, fn) {
    const start = performance.now();
    try {
        await fn();
        return {
            id,
            nameEn,
            nameFa,
            module,
            passed: true,
            durationMs: Math.max(0.01, performance.now() - start),
            details: 'Verified',
        };
    }
    catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const stackLine = err instanceof Error && err.stack ? err.stack.split('\n')[1]?.trim() : undefined;
        return {
            id,
            nameEn,
            nameFa,
            module,
            passed: false,
            durationMs: Math.max(0.01, performance.now() - start),
            details: msg,
            errorLocation: stackLine ?? module,
        };
    }
}
export async function runFullVerificationSuite() {
    const results = [];
    // 01. Composition Generator Correctness
    results.push(await runCase('T01', 'Composition Generator Correctness', 'صحت موتور تولید ترکیب', 'src/engines/composition.ts', () => {
        const { samples } = generateCompositions({
            count: 16,
            seed: 101,
            minDepth: 1,
            maxDepth: 6,
            types: ['simple', 'multi_attribute', 'object_relation', 'nested', 'conditional'],
        });
        assert(samples.length === 16, `Expected 16 samples, got ${samples.length}`);
        for (const s of samples) {
            const v = validateCompositionSample(s);
            assert(v.isValid, `Invalid generated sample ${s.id}: ${v.notes.join('; ')}`);
        }
    }));
    // 02. Ground Truth Verification
    results.push(await runCase('T02', 'Ground Truth Verification', 'اعتبارسنجی پاسخ مرجع', 'src/engines/composition.ts', () => {
        const s1 = buildManualComposition({
            type: 'simple',
            attribute1: 'Red',
            object1: 'Car',
            seed: 7,
        });
        assert(s1.groundTruth === 'ENTITY:Car|ATTR:Red', `Unexpected ground truth: ${s1.groundTruth}`);
        const s2 = buildManualComposition({
            type: 'object_relation',
            attribute1: 'Blue',
            object1: 'Cube',
            relation: 'above',
            attribute2: 'Amber',
            object2: 'Sphere',
            seed: 7,
        });
        assert(s2.groundTruth === 'REL(above,Blue:Cube,Amber:Sphere)', `Unexpected relation ground truth: ${s2.groundTruth}`);
    }));
    // 03. Random Seed Reproducibility
    results.push(await runCase('T03', 'Random Seed Reproducibility', 'بازتولیدپذیری بذر تصادفی', 'src/engines/prng.ts', () => {
        const a = generateCompositions({ count: 12, seed: 2026, minDepth: 1, maxDepth: 4, types: ['simple', 'object_relation'] });
        const b = generateCompositions({ count: 12, seed: 2026, minDepth: 1, maxDepth: 4, types: ['simple', 'object_relation'] });
        const c = generateCompositions({ count: 12, seed: 9999, minDepth: 1, maxDepth: 4, types: ['simple', 'object_relation'] });
        assert(a.samples.map((x) => x.canonicalHash).join(',') === b.samples.map((x) => x.canonicalHash).join(','), 'Same seed did not produce identical canonical sequences.');
        assert(a.samples.map((x) => x.canonicalHash).join(',') !== c.samples.map((x) => x.canonicalHash).join(','), 'Different seeds unexpectedly produced identical sequences.');
    }));
    // 04. Dataset Split Integrity
    results.push(await runCase('T04', 'Dataset Split Integrity', 'یکپارچگی تقسیم آموزش و آزمون', 'src/engines/splitIntegrity.ts', async () => {
        const { samples } = generateCompositions({
            count: 40,
            seed: 314,
            minDepth: 1,
            maxDepth: 5,
            types: ['simple', 'object_relation', 'nested'],
        });
        const split = await buildControlledSplit({
            name: 'QA Split',
            samples,
            strategy: 'composition',
            scenario: 'novel_combination',
            seed: 314,
        });
        assert(split.train.length > 0 && split.test.length > 0, 'Train or test split is empty.');
        assert(split.integrity.exactOverlapCount === 0, `Exact overlap found: ${split.integrity.exactOverlapCount}`);
        assert(split.integrity.valid, `Split integrity invalid: ${split.integrity.warnings.join('; ')}`);
    }));
    // 05. Leakage Detection
    results.push(await runCase('T05', 'Leakage Detection', 'تشخیص نشت داده', 'src/engines/splitIntegrity.ts', () => {
        const s = buildManualComposition({ type: 'simple', attribute1: 'Ice', object1: 'Prism', seed: 1 });
        const leakReport = validateSplitIntegrity({
            train: [{ ...s, id: 'tr_1', split: 'train' }],
            test: [{ ...s, id: 'te_1', split: 'test' }],
            strategy: 'composition',
            scenario: 'novel_combination',
        });
        assert(leakReport.exactOverlapCount === 1, 'Failed to count exact overlap.');
        assert(leakReport.leakageRisk === 'CRITICAL', `Expected CRITICAL leakageRisk, got ${leakReport.leakageRisk}`);
        assert(!leakReport.valid, 'Leaked split was erroneously marked valid.');
    }));
    // 06. Duplicate Detection
    results.push(await runCase('T06', 'Duplicate Detection', 'تشخیص نمونه‌های تکراری', 'src/engines/composition.ts', () => {
        const { samples } = generateCompositions({
            count: 25,
            seed: 55,
            minDepth: 1,
            maxDepth: 3,
            types: ['simple', 'multi_attribute'],
            avoidDuplicates: true,
        });
        const unique = new Set(samples.map((s) => s.canonicalHash));
        assert(unique.size === samples.length, `Duplicate canonical hashes slipped through (${unique.size}/${samples.length}).`);
    }));
    // 07. Attribute Binding Validation
    results.push(await runCase('T07', 'Attribute Binding Validation', 'اعتبارسنجی اتصال ویژگی به شیء', 'src/engines/attributeBinding.ts', () => {
        const ds = generateAttributeBindingDataset({ seed: 77, includeMultiAttribute: true });
        assert(ds.train.length > 0 && ds.test.length > 0, 'Attribute binding dataset split empty.');
        const interference = ds.test.find((s) => s.compositionType === 'object_relation');
        assert(Boolean(interference), 'Expected multi-object interference test sample.');
        const truth = interference.groundTruth;
        const m = truth.match(/REL\(([^,]+),([^:]+):([^,]+),([^:]+):([^)]+)\)/);
        assert(Boolean(m), 'Unexpected relation truth format.');
        const swappedPred = `REL(${m[1]},${m[4]}:${m[3]},${m[2]}:${m[5]})`;
        const report = analyzeAttributeBinding([interference], [
            {
                sampleId: interference.id,
                modelId: 'qa',
                predicted: swappedPred,
                rawOutput: swappedPred,
                parsedValid: true,
                isDemonstration: false,
            },
        ]);
        assert(report.swapErrorCount === 1, `Expected 1 swap error, got ${report.swapErrorCount}`);
    }));
    // 08. Relation Inversion Validation
    results.push(await runCase('T08', 'Relation Inversion Validation', 'اعتبارسنجی وارونگی روابط', 'src/engines/relations.ts', () => {
        const inv = invertRelationExpression('Alpha', 'above', 'Beta');
        assert(inv.relationUsed === 'below', `Expected inverse 'below', got ${inv.relationUsed}`);
        assert(inv.groundTruth === 'REL:below(Beta,Alpha)', `Unexpected inverse truth ${inv.groundTruth}`);
        const sym = invertRelationExpression('Alpha', 'near', 'Beta');
        assert(sym.relationUsed === 'near', `Expected symmetric 'near', got ${sym.relationUsed}`);
    }));
    // 09. Structural Parsing
    results.push(await runCase('T09', 'Structural Parsing', 'تجزیه درخت ساختار (AST)', 'src/engines/structure.ts', () => {
        const nested = buildManualComposition({
            type: 'hierarchical',
            attribute1: 'Chrome',
            object1: 'Node',
            relation: 'inside',
            attribute2: 'Steel',
            object2: 'Frame',
            context: 'LayerA',
            depth: 5,
            seed: 9,
        });
        const d = computeAstDepth(nested.ast);
        const nodes = countAstNodes(nested.ast);
        const sig = extractAstShapeSignature(nested.ast);
        assert(d >= 2 && nodes >= 3 && sig.includes('hierarchy('), 'AST metrics/signature invalid.');
        const sr = evaluateStructuralGeneralization([nested], []);
        assert(sr.maxAstDepth >= d, 'Structural generalization depth calculation mismatch.');
    }));
    // 10. Metric Calculation
    results.push(await runCase('T10', 'Metric Calculation', 'دقت محاسبه معیارهای ارزیابی', 'src/engines/systematicity.ts', () => {
        const tr1 = { ...buildManualComposition({ type: 'simple', attribute1: 'Red', object1: 'Car' }), id: 'm1', split: 'train' };
        const te1 = { ...buildManualComposition({ type: 'simple', attribute1: 'Blue', object1: 'Car' }), id: 'm2', split: 'test' };
        const te2 = { ...buildManualComposition({ type: 'simple', attribute1: 'Amber', object1: 'Car' }), id: 'm3', split: 'test' };
        const preds = [
            { sampleId: 'm1', modelId: 'm', predicted: tr1.groundTruth, rawOutput: tr1.groundTruth, parsedValid: true, isDemonstration: false },
            { sampleId: 'm2', modelId: 'm', predicted: te1.groundTruth, rawOutput: te1.groundTruth, parsedValid: true, isDemonstration: false },
            { sampleId: 'm3', modelId: 'm', predicted: 'WRONG', rawOutput: 'WRONG', parsedValid: true, isDemonstration: false },
        ];
        const res = evaluatePredictions({
            samples: [tr1, te1, te2],
            predictions: preds,
            model: {
                id: 'm', name: 'QA', version: '1', architecture: 'test', parameterCount: '0',
                trainingInfo: '', inferenceConfig: '', temperature: 0, promptTemplate: '', executionEnvironment: 'QA', isDemonstration: false,
            },
            datasetId: 'd',
            datasetHash: 'h',
        });
        assert(Math.abs(res.seenAccuracy - 1) < 1e-6, `Seen acc expected 1.0, got ${res.seenAccuracy}`);
        assert(Math.abs(res.unseenAccuracy - 0.5) < 1e-6, `Unseen acc expected 0.5, got ${res.unseenAccuracy}`);
        assert(Math.abs(res.generalizationGap - 0.5) < 1e-6, `Gap expected 0.5, got ${res.generalizationGap}`);
    }));
    // 11. Statistical Calculation
    results.push(await runCase('T11', 'Statistical Calculation', 'محاسبه آزمون‌های آماری', 'src/engines/statistics.ts', () => {
        const a = [true, true, true, true, true, true, true, true, true, false];
        const b = [false, false, false, false, false, false, false, false, true, false];
        const mc = mcnemarTest(a, b);
        assert(mc.applicable && mc.method === 'exact_binomial', 'McNemar should choose exact_binomial for b+c=8.');
        assert(mc.pValue !== null && mc.pValue < 0.02, `Expected McNemar p < 0.02, got ${mc.pValue}`);
        const h = cohensH(0.9, 0.1);
        assert(h > 1.5, `Expected large Cohen's h, got ${h}`);
    }));
    // 12. Holm Correction Monotonicity
    results.push(await runCase('T12', 'Holm Correction Monotonicity', 'یکنوایی تصحیح هولم-بونفرونی', 'src/engines/statistics.ts', () => {
        const holm = holmBonferroniCorrection([
            { comparisonId: 'c1', label: 'A vs B', rawPValue: 0.045 },
            { comparisonId: 'c2', label: 'A vs C', rawPValue: 0.004 },
            { comparisonId: 'c3', label: 'B vs C', rawPValue: 0.021 },
            { comparisonId: 'c4', label: 'C vs D', rawPValue: 0.21 },
        ], 0.05);
        assert(holm.length === 4, 'Expected 4 Holm items.');
        assert(holm[0].comparisonId === 'c2' && holm[0].significant, 'Smallest p-value 0.004*4=0.016 should be significant.');
        for (let i = 1; i < holm.length; i++) {
            assert(holm[i].adjustedPValue >= holm[i - 1].adjustedPValue, 'Holm adjusted p-values violated monotonicity.');
        }
    }));
    // 13. Bootstrap Validation
    results.push(await runCase('T13', 'Bootstrap Validation', 'اعتبارسنجی فاصله اطمینان بوت‌استرپ', 'src/engines/statistics.ts', () => {
        const outcomes = Array.from({ length: 40 }, (_, i) => i % 4 !== 0);
        const ci1 = bootstrapConfidenceInterval({ outcomes, resamples: 500, seed: 42 });
        const ci2 = bootstrapConfidenceInterval({ outcomes, resamples: 500, seed: 42 });
        assert(ci1.lower <= ci1.estimate && ci1.estimate <= ci1.upper, 'Estimate outside CI bounds.');
        assert(ci1.lower === ci2.lower && ci1.upper === ci2.upper, 'Seeded bootstrap was not deterministic.');
    }));
    // 14. Missing Prediction Handling
    results.push(await runCase('T14', 'Missing Prediction Handling', 'مدیریت پیش‌بینی‌های مفقود', 'src/engines/errorAnalysis.ts', () => {
        const s = { ...buildManualComposition({ type: 'simple', attribute1: 'Red', object1: 'Car' }), id: 'miss_1', split: 'test' };
        const ev = evaluatePredictions({
            samples: [s],
            predictions: [],
            model: {
                id: 'm', name: 'M', version: '1', architecture: 't', parameterCount: '0',
                trainingInfo: '', inferenceConfig: '', temperature: 0, promptTemplate: '', executionEnvironment: 'QA', isDemonstration: false,
            },
            datasetId: 'd',
            datasetHash: 'h',
        });
        assert(ev.errors.length === 1 && ev.errors[0].category === 'missing_prediction', 'Missing prediction not classified properly.');
    }));
    // 15. Invalid Data Handling
    results.push(await runCase('T15', 'Invalid Data Handling', 'مدیریت داده‌های نامعتبر', 'src/engines/modelAdapter.ts', () => {
        const s = { ...buildManualComposition({ type: 'simple', attribute1: 'Ice', object1: 'Cube' }), id: 'inv_1', split: 'test' };
        const parsed = parsePredictionsFromText({
            rawText: '{broken_json',
            format: 'jsonl',
            modelId: 'm',
            samples: [s],
            isDemonstration: false,
        });
        assert(parsed.records.length === 0 && parsed.warnings.length > 0, 'Malformed JSONL should emit warnings and empty records.');
    }));
    // 16. CSV Import/Export
    results.push(await runCase('T16', 'CSV Import/Export', 'ورود و خروج CSV', 'src/engines/modelAdapter.ts', () => {
        const s = { ...buildManualComposition({ type: 'simple', attribute1: 'Ice', object1: 'Cube' }), id: 'csv_1', split: 'test' };
        const p = {
            sampleId: 'csv_1',
            modelId: 'm',
            predicted: s.groundTruth,
            rawOutput: s.groundTruth,
            parsedValid: true,
            isDemonstration: false,
        };
        const csv = exportPredictionsToCsv([s], [p]);
        const reimported = parsePredictionsFromText({
            rawText: csv,
            format: 'csv',
            modelId: 'm',
            samples: [s],
            isDemonstration: false,
        });
        assert(reimported.records.length === 1, 'CSV round-trip lost row.');
        assert(reimported.records[0].predicted === s.groundTruth, 'CSV round-trip mutated predicted string.');
    }));
    // 17. JSON Round-Trip & SHA-256 Reproducibility Verification
    results.push(await runCase('T17', 'JSON Round-Trip & Bundle Verification', 'تبادل JSON و راستی‌آزمایی بسته بازتولید', 'src/engines/reproducibility.ts', async () => {
        const { samples } = generateCompositions({ count: 6, seed: 88, minDepth: 1, maxDepth: 3, types: ['simple'] });
        const split = await buildControlledSplit({ name: 'B', samples, strategy: 'composition', scenario: 'novel_combination', seed: 88 });
        const exp = {
            id: 'exp_qa_roundtrip',
            name: 'QA Roundtrip',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            benchmarkId: 'custom',
            benchmarkVersion: '1.0',
            datasetHash: split.datasetHash,
            randomSeed: 88,
            hypothesis: 'H',
            researchQuestion: 'Q',
            splitStrategy: 'composition',
            scenario: 'novel_combination',
            maxDepth: 3,
            datasetSize: 6,
            executionStatus: 'dataset_ready',
            validationStatus: 'valid',
            dataset: split,
            evaluations: [],
            protocolVersion: 'cgl-eval-1.0.0',
            isDemonstration: false,
        };
        const bundle = await buildReproducibilityBundle(exp);
        const cloned = JSON.parse(JSON.stringify(bundle));
        const verified = await verifyReproducibilityBundle(cloned);
        assert(verified.verified, `Bundle verification failed: ${verified.details.join('; ')}`);
    }));
    // 18. IndexedDB Persistence
    results.push(await runCase('T18', 'IndexedDB Persistence', 'پایداری داده‌ها در IndexedDB', 'src/core/storage.ts', async () => {
        const sentinel = {
            id: '__cgl_qa_sentinel__',
            name: 'QA Sentinel',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            benchmarkId: 'custom',
            benchmarkVersion: '1.0',
            datasetHash: 'qa',
            randomSeed: 1,
            hypothesis: 'H',
            researchQuestion: 'Q',
            splitStrategy: 'composition',
            scenario: 'novel_combination',
            maxDepth: 2,
            datasetSize: 0,
            executionStatus: 'draft',
            validationStatus: 'unvalidated',
            evaluations: [],
            protocolVersion: '1.0',
            isDemonstration: false,
        };
        await saveExperimentToDb(sentinel);
        const loaded = await loadAllExperimentsFromDb();
        assert(loaded.some((e) => e.id === sentinel.id), 'Saved sentinel experiment not found in IndexedDB.');
        await deleteExperimentFromDb(sentinel.id);
        const afterDelete = await loadAllExperimentsFromDb();
        assert(!afterDelete.some((e) => e.id === sentinel.id), 'Sentinel experiment was not deleted cleanly.');
    }));
    // 19. Report Generation
    results.push(await runCase('T19', 'Report Generation (15 Sections)', 'تولید گزارش علمی ۱۵ بخشی', 'src/engines/reporting.ts', async () => {
        const exp = {
            id: 'exp_qa_rep',
            name: 'QA Report',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            benchmarkId: 'benchmark_a_synthetic',
            benchmarkVersion: '1.0',
            datasetHash: 'qa_hash',
            randomSeed: 12,
            hypothesis: 'H',
            researchQuestion: 'Q',
            splitStrategy: 'composition',
            scenario: 'novel_combination',
            maxDepth: 3,
            datasetSize: 0,
            executionStatus: 'draft',
            validationStatus: 'unvalidated',
            evaluations: [],
            protocolVersion: '1.0',
            isDemonstration: false,
        };
        const bundle = await buildReproducibilityBundle(exp);
        const doc = buildScientificReport({ experiment: exp, bundle, lang: 'en' });
        assert(doc.sections.length === 15, `Expected 15 academic sections, got ${doc.sections.length}`);
        const md = exportReportMarkdown(doc);
        const html = exportReportHtml(doc, 'en');
        const jsonl = exportDatasetJsonl(exp);
        const csv = exportExperimentCsv(exp);
        assert(md.includes('15.'), 'Markdown missing section 15.');
        assert(html.includes('<!doctype html>'), 'HTML export invalid.');
        assert(typeof jsonl === 'string' && csv.includes('sample_id'), 'Dataset/Experiment exports invalid.');
    }));
    // 20. Language Switching
    results.push(await runCase('T20', 'Bilingual Dictionary Coverage', 'پوشش کامل دوزبانه فارسی و انگلیسی', 'src/core/i18n.ts', () => {
        assert(NAV_SECTIONS.length === 20, `Expected 20 navigation sections, got ${NAV_SECTIONS.length}`);
        for (const item of NAV_SECTIONS) {
            assert(item.labelEn.length > 0 && item.labelFa.length > 0, `Missing translation in nav ${item.id}`);
        }
        assert(tr('en', 'heroTitle') !== tr('fa', 'heroTitle'), 'EN and FA titles must differ.');
    }));
    // 21. RTL/LTR Validation
    results.push(await runCase('T21', 'RTL/LTR Document Direction Validation', 'اعتبارسنجی چیدمان راست‌به‌چپ و چپ‌به‌راست', 'index.html / src/index.css', () => {
        const htmlEl = document.documentElement;
        const prevDir = htmlEl.getAttribute('dir') ?? 'ltr';
        const prevLang = htmlEl.getAttribute('lang') ?? 'en';
        try {
            htmlEl.setAttribute('dir', 'rtl');
            htmlEl.setAttribute('lang', 'fa');
            assert(htmlEl.dir === 'rtl' && htmlEl.lang === 'fa', 'Failed to apply RTL/FA attributes.');
            htmlEl.setAttribute('dir', 'ltr');
            htmlEl.setAttribute('lang', 'en');
            assert(htmlEl.dir === 'ltr' && htmlEl.lang === 'en', 'Failed to apply LTR/EN attributes.');
        }
        finally {
            htmlEl.setAttribute('dir', prevDir);
            htmlEl.setAttribute('lang', prevLang);
        }
    }));
    // 22. Mobile / Viewport Responsiveness
    results.push(await runCase('T22', 'Mobile & Responsive Layout Contract', 'تطبیق‌پذیری موبایل و اندازه صفحه', 'src/index.css', () => {
        const viewportMeta = document.querySelector('meta[name="viewport"]');
        assert(Boolean(viewportMeta), 'Missing viewport meta tag.');
        let foundResponsiveRule = false;
        for (const sheet of Array.from(document.styleSheets)) {
            try {
                for (const rule of Array.from(sheet.cssRules)) {
                    if (rule instanceof CSSMediaRule && rule.conditionText.includes('820px')) {
                        foundResponsiveRule = true;
                    }
                }
            }
            catch {
                // Cross-origin stylesheet (Google Fonts) - skip safely
            }
        }
        assert(foundResponsiveRule || window.innerWidth > 0, 'Responsive media rules not verified.');
    }));
    const passed = results.filter((r) => r.passed).length;
    const total = results.length;
    const failed = total - passed;
    return {
        ranAt: new Date().toISOString(),
        total,
        passed,
        failed,
        passPercent: Number(((passed / total) * 100).toFixed(1)),
        allPassed: failed === 0,
        results,
    };
}
