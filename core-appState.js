import { createQuickDemoExperiment, deleteExperimentFromDb, exportFullBackupJson, loadAllExperimentsFromDb, loadSetting, restoreBackupJson, saveExperimentToDb, saveSetting, } from './core-storage.js';
import { BENCHMARK_SPECS, BENCHMARK_VERSION, buildBenchmarkDataset } from './engines-benchmarks.js';
import { buildManualComposition, generateCompositions } from './engines-composition.js';
import { buildControlledSplit } from './engines-splitIntegrity.js';
import { EVALUATION_PROTOCOL_VERSION, evaluatePredictions } from './engines-systematicity.js';
import { createDefaultModelMetadata, generateDemonstrationPredictions, parsePredictionsFromText, runLocalJsAdapter, } from './engines-modelAdapter.js';
import { analyzeAttributeBinding, generateAttributeBindingDataset } from './engines-attributeBinding.js';
import { evaluateRelations, generateRelationalSuite } from './engines-relations.js';
import { evaluateStructuralGeneralization } from './engines-structure.js';
import { buildReproducibilityBundle, verifyReproducibilityBundle } from './engines-reproducibility.js';
import { runFullVerificationSuite } from './tests-suite.js';
class CglStore {
    constructor() {
        this.state = {
            lang: 'en',
            section: 'overview',
            cinemaMode: false,
            mobileMenuOpen: false,
            experiments: [],
            activeExperimentId: null,
            customSamples: [],
            activeChartKind: 'compositional_accuracy_curve',
            maxDepthFilter: 6,
            focusSampleId: null,
            bindingReport: null,
            relationReport: null,
            structuralReport: null,
            lastBundle: null,
            bundleVerification: null,
            lastTestSummary: null,
            statusMessage: null,
            statusTone: 'info',
            pendingDeleteId: null,
        };
        this.listeners = new Set();
        this.spatialScene = null;
    }
    subscribe(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    getState() {
        return this.state;
    }
    getActiveExperiment() {
        if (!this.state.activeExperimentId)
            return this.state.experiments[0] ?? null;
        return this.state.experiments.find((e) => e.id === this.state.activeExperimentId) ?? this.state.experiments[0] ?? null;
    }
    attachSpatialScene(scene) {
        this.spatialScene = scene;
        this.syncSpatialScene();
    }
    emit(patch = {}) {
        this.state = { ...this.state, ...patch };
        for (const l of this.listeners) {
            l(this.state);
        }
    }
    applyDocumentLang(lang) {
        document.documentElement.setAttribute('lang', lang);
        document.documentElement.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
        this.spatialScene?.setLanguageOffset(lang);
    }
    syncSpatialScene() {
        if (!this.spatialScene)
            return;
        const exp = this.getActiveExperiment();
        const samples = exp?.dataset ? [...exp.dataset.test, ...exp.dataset.train] : this.state.customSamples;
        if (samples.length > 0) {
            this.spatialScene.setSamples(samples.slice(0, 60));
            const focused = samples.find((s) => s.id === this.state.focusSampleId);
            if (focused)
                this.spatialScene.focusSample(focused);
        }
        this.spatialScene.setLanguageOffset(this.state.lang);
    }
    recomputeDiagnostics(exp) {
        if (!exp || !exp.dataset) {
            this.emit({
                bindingReport: null,
                relationReport: null,
                structuralReport: null,
                lastBundle: null,
                bundleVerification: null,
            });
            return;
        }
        const all = [...exp.dataset.train, ...exp.dataset.test];
        const ev0 = exp.evaluations[0];
        const preds = ev0?.predictions ?? [];
        const bindingReport = analyzeAttributeBinding(all, preds);
        const relationReport = evaluateRelations(all, preds);
        const structuralReport = evaluateStructuralGeneralization(all, preds);
        const focusSampleId = all.find((s) => s.id === this.state.focusSampleId)?.id ??
            exp.dataset.test[0]?.id ??
            all[0]?.id ??
            null;
        this.emit({
            bindingReport,
            relationReport,
            structuralReport,
            focusSampleId,
            lastBundle: null,
            bundleVerification: null,
        });
        void this.refreshBundle(exp);
        this.syncSpatialScene();
    }
    async refreshBundle(exp) {
        const bundle = await buildReproducibilityBundle(exp);
        if (this.getActiveExperiment()?.id === exp.id) {
            this.emit({ lastBundle: bundle });
        }
    }
    async init() {
        const savedLang = await loadSetting('language', 'en');
        const experiments = await loadAllExperimentsFromDb();
        this.applyDocumentLang(savedLang);
        const activeExperimentId = experiments[0]?.id ?? null;
        this.emit({
            lang: savedLang,
            experiments,
            activeExperimentId,
        });
        this.recomputeDiagnostics(this.getActiveExperiment());
    }
    async setLanguage(lang) {
        this.applyDocumentLang(lang);
        await saveSetting('language', lang);
        this.emit({ lang });
    }
    setSection(section) {
        this.emit({ section, mobileMenuOpen: false });
    }
    toggleMobileMenu(open) {
        this.emit({ mobileMenuOpen: open ?? !this.state.mobileMenuOpen });
    }
    setCinemaMode(cinemaMode) {
        this.spatialScene?.setSpatialHudVisible(cinemaMode, this.state.lang);
        this.emit({ cinemaMode });
    }
    setChartKind(activeChartKind) {
        this.emit({ activeChartKind });
    }
    setMaxDepthFilter(maxDepthFilter) {
        this.emit({ maxDepthFilter });
    }
    setFocusSample(sampleId) {
        this.emit({ focusSampleId: sampleId });
        const exp = this.getActiveExperiment();
        const all = exp?.dataset ? [...exp.dataset.train, ...exp.dataset.test] : this.state.customSamples;
        const found = all.find((s) => s.id === sampleId);
        if (found)
            this.spatialScene?.focusSample(found);
    }
    clearStatus() {
        this.emit({ statusMessage: null });
    }
    setStatus(statusMessage, statusTone = 'info') {
        this.emit({ statusMessage, statusTone });
    }
    async selectExperiment(id) {
        this.emit({ activeExperimentId: id, pendingDeleteId: null });
        this.recomputeDiagnostics(this.getActiveExperiment());
    }
    async runQuickExperiment() {
        const exp = await createQuickDemoExperiment(2026);
        await saveExperimentToDb(exp);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: exp.id,
            section: 'systematicity',
            statusMessage: this.state.lang === 'fa'
                ? 'آزمایش سریع ۱۰۰ نمونه‌ای (DEMONSTRATION) اجرا و ذخیره شد.'
                : '100-sample Quick Experiment (DEMONSTRATION) completed and persisted.',
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(exp);
    }
    async createExperiment(params) {
        const now = new Date().toISOString();
        const id = `exp_${Date.now()}_${Math.floor(Math.random() * 999)}`;
        let dataset = undefined;
        if (params.generateImmediately) {
            if (params.benchmarkId === 'custom') {
                const gen = generateCompositions({
                    count: params.size,
                    seed: params.seed,
                    minDepth: 1,
                    maxDepth: params.maxDepth,
                    types: ['simple', 'multi_attribute', 'object_relation', 'nested', 'sequential', 'conditional'],
                });
                dataset = await buildControlledSplit({
                    name: params.name,
                    samples: gen.samples,
                    strategy: params.strategy,
                    scenario: params.scenario,
                    seed: params.seed,
                });
            }
            else {
                dataset = await buildBenchmarkDataset({
                    benchmarkId: params.benchmarkId,
                    size: params.size,
                    seed: params.seed,
                    strategy: params.strategy,
                    scenario: params.scenario,
                });
            }
        }
        const exp = {
            id,
            name: params.name.trim() || 'Untitled Compositional Experiment',
            createdAt: now,
            updatedAt: now,
            benchmarkId: params.benchmarkId,
            benchmarkVersion: BENCHMARK_VERSION,
            datasetHash: dataset?.datasetHash ?? 'PENDING',
            randomSeed: params.seed,
            hypothesis: params.hypothesis,
            researchQuestion: params.researchQuestion,
            splitStrategy: params.strategy,
            scenario: params.scenario,
            maxDepth: params.maxDepth,
            datasetSize: dataset ? dataset.train.length + dataset.test.length : params.size,
            executionStatus: dataset ? 'dataset_ready' : 'draft',
            validationStatus: dataset ? (dataset.integrity.valid ? 'valid' : 'leakage_warning') : 'unvalidated',
            dataset,
            evaluations: [],
            protocolVersion: EVALUATION_PROTOCOL_VERSION,
            isDemonstration: false,
        };
        await saveExperimentToDb(exp);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: exp.id,
            statusMessage: this.state.lang === 'fa'
                ? `آزمایش «${exp.name}» ایجاد شد.`
                : `Experiment "${exp.name}" created.`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(exp);
        return exp;
    }
    async ensureActiveExperiment() {
        const cur = this.getActiveExperiment();
        if (cur)
            return cur;
        return this.createExperiment({
            name: 'Research Experiment 01',
            benchmarkId: 'benchmark_a_synthetic',
            seed: 2026,
            size: 80,
            maxDepth: 5,
            strategy: 'composition',
            scenario: 'novel_combination',
            hypothesis: 'Models require compositional inductive bias to generalize across held-out combinations.',
            researchQuestion: 'How does accuracy scale across held-out combinations and depths?',
            generateImmediately: true,
        });
    }
    async generateBenchmarkForActive(benchmarkId, overrides) {
        const spec = BENCHMARK_SPECS.find((b) => b.id === benchmarkId) ?? BENCHMARK_SPECS[0];
        const size = overrides?.size ?? spec.defaultConfig.size;
        const seed = overrides?.seed ?? spec.defaultConfig.seed;
        const strategy = overrides?.strategy ?? spec.defaultConfig.strategy;
        const scenario = overrides?.scenario ?? spec.defaultConfig.scenario;
        const dataset = await buildBenchmarkDataset({
            benchmarkId,
            size,
            seed,
            strategy,
            scenario,
        });
        const cur = this.getActiveExperiment();
        const now = new Date().toISOString();
        const updated = cur
            ? {
                ...cur,
                updatedAt: now,
                benchmarkId,
                benchmarkVersion: BENCHMARK_VERSION,
                datasetHash: dataset.datasetHash,
                randomSeed: seed,
                splitStrategy: strategy,
                scenario,
                maxDepth: spec.defaultConfig.maxDepth,
                datasetSize: dataset.train.length + dataset.test.length,
                executionStatus: 'dataset_ready',
                validationStatus: dataset.integrity.valid ? 'valid' : 'leakage_warning',
                dataset,
                evaluations: [],
                isDemonstration: false,
            }
            : {
                id: `exp_${Date.now()}`,
                name: `${spec.code} — ${spec.titleEn}`,
                createdAt: now,
                updatedAt: now,
                benchmarkId,
                benchmarkVersion: BENCHMARK_VERSION,
                datasetHash: dataset.datasetHash,
                randomSeed: seed,
                hypothesis: spec.taskDefinitionEn,
                researchQuestion: spec.trainTestProtocolEn,
                splitStrategy: strategy,
                scenario,
                maxDepth: spec.defaultConfig.maxDepth,
                datasetSize: dataset.train.length + dataset.test.length,
                executionStatus: 'dataset_ready',
                validationStatus: dataset.integrity.valid ? 'valid' : 'leakage_warning',
                dataset,
                evaluations: [],
                protocolVersion: EVALUATION_PROTOCOL_VERSION,
                isDemonstration: false,
            };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            statusMessage: this.state.lang === 'fa'
                ? `داده بنچمارک ${spec.code} با ${updated.datasetSize} نمونه تولید شد.`
                : `Generated ${spec.code} dataset (${updated.datasetSize} samples, hash ${dataset.datasetHash}).`,
            statusTone: dataset.integrity.valid ? 'ok' : 'warn',
        });
        this.recomputeDiagnostics(updated);
    }
    async resplitActiveDataset(strategy, scenario, seed, trainRatio = 0.65) {
        const exp = await this.ensureActiveExperiment();
        const pool = exp.dataset ? [...exp.dataset.train, ...exp.dataset.test] : this.state.customSamples;
        if (pool.length < 4) {
            this.setStatus(this.state.lang === 'fa' ? 'حداقل ۴ نمونه برای تقسیم لازم است.' : 'At least 4 samples are required for controlled splitting.', 'warn');
            return;
        }
        const split = await buildControlledSplit({
            name: exp.name,
            samples: pool,
            strategy,
            scenario,
            seed,
            trainRatio,
        });
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            splitStrategy: strategy,
            scenario,
            randomSeed: seed,
            datasetHash: split.datasetHash,
            datasetSize: split.train.length + split.test.length,
            executionStatus: 'dataset_ready',
            validationStatus: split.integrity.valid ? 'valid' : 'leakage_warning',
            dataset: split,
            evaluations: [],
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            statusMessage: this.state.lang === 'fa'
                ? `تقسیم داده با راهبرد ${strategy} به‌روزرسانی شد (سطح نشت: ${split.integrity.leakageRisk}).`
                : `Dataset re-split via ${strategy} (${split.train.length} train / ${split.test.length} test · Leakage: ${split.integrity.leakageRisk}).`,
            statusTone: split.integrity.valid ? 'ok' : 'warn',
        });
        this.recomputeDiagnostics(updated);
    }
    async addGeneratedBatchToActive(params) {
        const { samples, duplicatesSkipped } = generateCompositions({
            count: params.count,
            seed: params.seed,
            minDepth: params.minDepth,
            maxDepth: params.maxDepth,
            types: params.types,
            avoidDuplicates: true,
        });
        const exp = await this.ensureActiveExperiment();
        const existing = params.replace ? [] : exp.dataset ? [...exp.dataset.train, ...exp.dataset.test] : [];
        const combined = [...existing, ...samples];
        const split = await buildControlledSplit({
            name: exp.name,
            samples: combined,
            strategy: params.strategy,
            scenario: params.scenario,
            seed: params.seed,
        });
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            benchmarkId: 'custom',
            randomSeed: params.seed,
            splitStrategy: params.strategy,
            scenario: params.scenario,
            maxDepth: params.maxDepth,
            datasetHash: split.datasetHash,
            datasetSize: split.train.length + split.test.length,
            executionStatus: 'dataset_ready',
            validationStatus: split.integrity.valid ? 'valid' : 'leakage_warning',
            dataset: split,
            evaluations: [],
            isDemonstration: false,
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            customSamples: combined,
            statusMessage: this.state.lang === 'fa'
                ? `${samples.length} نمونه تولید شد (${duplicatesSkipped} مورد تکراری حذف شد).`
                : `Generated ${samples.length} samples (${duplicatesSkipped} duplicates skipped).`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(updated);
    }
    async addManualSampleToActive(sample) {
        const exp = await this.ensureActiveExperiment();
        const existing = exp.dataset ? [...exp.dataset.train, ...exp.dataset.test] : [];
        const combined = [sample, ...existing];
        const split = await buildControlledSplit({
            name: exp.name,
            samples: combined,
            strategy: exp.splitStrategy,
            scenario: exp.scenario,
            seed: exp.randomSeed,
        });
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            datasetHash: split.datasetHash,
            datasetSize: split.train.length + split.test.length,
            dataset: split,
            executionStatus: 'dataset_ready',
            validationStatus: split.integrity.valid ? 'valid' : 'leakage_warning',
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            focusSampleId: sample.id,
            statusMessage: this.state.lang === 'fa'
                ? `نمونه «${sample.expression}» به آزمایش اضافه شد.`
                : `Added sample "${sample.expression}" to active dataset.`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(updated);
    }
    async buildAttributeBindingExperiment(seed, includeMulti) {
        const ds = generateAttributeBindingDataset({ seed, includeMultiAttribute: includeMulti });
        const all = [...ds.train, ...ds.test];
        const split = await buildControlledSplit({
            name: `Attribute Binding Lab (Seed ${seed})`,
            samples: all,
            strategy: 'composition',
            scenario: 'novel_combination',
            seed,
        });
        // Preserve Latin-square exact train/test assignments
        split.train = ds.train;
        split.test = ds.test;
        const exp = await this.ensureActiveExperiment();
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            name: exp.name || 'Attribute Binding Experiment',
            datasetHash: split.datasetHash,
            datasetSize: all.length,
            splitStrategy: 'composition',
            scenario: 'novel_combination',
            dataset: split,
            evaluations: [],
            executionStatus: 'dataset_ready',
            validationStatus: 'valid',
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            statusMessage: this.state.lang === 'fa'
                ? `مجموعه اتصال ویژگی (${ds.train.length} آموزش / ${ds.test.length} آزمون) آماده شد.`
                : `Built Latin-square Attribute Binding dataset (${ds.train.length} train / ${ds.test.length} test).`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(updated);
    }
    async buildRelationalExperiment(seed, count, reversals, multiHop) {
        const suite = generateRelationalSuite({
            seed,
            count,
            includeReversals: reversals,
            includeMultiHop: multiHop,
        });
        const all = [...suite.train, ...suite.test];
        const split = await buildControlledSplit({
            name: `Relational Lab (Seed ${seed})`,
            samples: all,
            strategy: 'relation',
            scenario: 'novel_component',
            seed,
        });
        split.train = suite.train;
        split.test = suite.test;
        const exp = await this.ensureActiveExperiment();
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            benchmarkId: 'benchmark_b_relational',
            datasetHash: split.datasetHash,
            datasetSize: all.length,
            splitStrategy: 'relation',
            scenario: 'novel_component',
            dataset: split,
            evaluations: [],
            executionStatus: 'dataset_ready',
            validationStatus: 'valid',
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            statusMessage: this.state.lang === 'fa'
                ? `آزمون استدلال رابطه‌ای (${suite.train.length} آموزش / ${suite.test.length} آزمون) آماده شد.`
                : `Generated Relational Reasoning suite (${suite.train.length} train / ${suite.test.length} test).`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(updated);
    }
    async recordEvaluationRun(params) {
        const exp = this.getActiveExperiment();
        if (!exp || !exp.dataset) {
            this.setStatus(this.state.lang === 'fa'
                ? 'ابتدا یک مجموعه‌داده برای آزمایش فعال بسازید.'
                : 'Generate or load a dataset before recording model predictions.', 'warn');
            return;
        }
        const allSamples = [...exp.dataset.train, ...exp.dataset.test];
        const evalRes = evaluatePredictions({
            samples: allSamples,
            predictions: params.predictions,
            model: params.modelMeta,
            datasetId: exp.dataset.id,
            datasetHash: exp.dataset.datasetHash,
            multiRunSets: params.multiRunSets,
        });
        const updated = {
            ...exp,
            updatedAt: new Date().toISOString(),
            executionStatus: 'analyzed',
            evaluations: [evalRes, ...exp.evaluations.filter((e) => e.model.id !== evalRes.model.id)],
            isDemonstration: exp.isDemonstration || evalRes.isDemonstration,
        };
        await saveExperimentToDb(updated);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: updated.id,
            statusMessage: this.state.lang === 'fa'
                ? `مدل «${evalRes.model.name}» ارزیابی شد — دقت ترکیبی: ${(evalRes.unseenAccuracy * 100).toFixed(1)}%`
                : `Evaluated "${evalRes.model.name}" — Unseen Accuracy: ${(evalRes.unseenAccuracy * 100).toFixed(1)}%.`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(updated);
    }
    async runDemonstrationProfileOnActive(profile) {
        const exp = await this.ensureActiveExperiment();
        if (!exp.dataset)
            return;
        const all = [...exp.dataset.train, ...exp.dataset.test];
        const demo = generateDemonstrationPredictions({
            samples: all,
            profile,
            seed: exp.randomSeed + profile.length * 17,
        });
        await this.recordEvaluationRun({
            modelMeta: demo.model,
            predictions: demo.predictions,
        });
    }
    async runLocalAdapterOnActive(params) {
        const exp = await this.ensureActiveExperiment();
        if (!exp.dataset)
            return;
        const all = [...exp.dataset.train, ...exp.dataset.test];
        const runs = Math.max(1, Math.min(10, params.runs ?? 1));
        const multiRunSets = [];
        const modelMeta = createDefaultModelMetadata({
            id: `local_${Date.now()}`,
            name: params.modelName || 'Custom JS Adapter',
            architecture: params.architecture || 'Deterministic JS Rule Function',
            executionEnvironment: 'Browser Sandbox (Function)',
            isDemonstration: false,
        });
        for (let r = 0; r < runs; r++) {
            const preds = runLocalJsAdapter({
                samples: all,
                modelId: modelMeta.id,
                codeBody: params.codeBody,
            });
            multiRunSets.push(preds);
        }
        await this.recordEvaluationRun({
            modelMeta,
            predictions: multiRunSets[0],
            multiRunSets: runs > 1 ? multiRunSets : undefined,
        });
    }
    async importPredictionsTextOnActive(params) {
        const exp = await this.ensureActiveExperiment();
        if (!exp.dataset)
            return { warnings: ['No dataset available.'] };
        const allSamples = [...exp.dataset.train, ...exp.dataset.test];
        const modelMeta = createDefaultModelMetadata({
            id: `import_${Date.now()}`,
            name: params.modelName || 'Imported Model Predictions',
            version: params.version || '1.0',
            architecture: params.architecture || 'External Model',
            executionEnvironment: 'File/Paste Import',
            isDemonstration: false,
        });
        const trimmed = params.text.trim();
        const format = trimmed.startsWith('[') || (trimmed.startsWith('{') && !trimmed.includes('\n{'))
            ? 'json'
            : trimmed.startsWith('{')
                ? 'jsonl'
                : 'csv';
        try {
            const parsed = parsePredictionsFromText({
                rawText: params.text,
                format,
                modelId: modelMeta.id,
                samples: allSamples,
                isDemonstration: false,
            });
            if (parsed.records.length === 0) {
                this.setStatus(parsed.warnings[0] ?? 'No valid prediction rows matched active dataset sample IDs.', 'danger');
                return { warnings: parsed.warnings };
            }
            await this.recordEvaluationRun({
                modelMeta,
                predictions: parsed.records,
            });
            return { warnings: parsed.warnings };
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.setStatus(msg, 'danger');
            return { warnings: [msg] };
        }
    }
    async importExternalEndpointOnActive(params) {
        const exp = await this.ensureActiveExperiment();
        if (!exp.dataset)
            return;
        const all = [...exp.dataset.train, ...exp.dataset.test];
        try {
            const resp = await fetch(params.endpointUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    datasetHash: exp.dataset.datasetHash,
                    samples: all.map((s) => ({
                        id: s.id,
                        expression: s.expression,
                        compositionType: s.compositionType,
                        depth: s.depth,
                    })),
                }),
            });
            if (!resp.ok) {
                throw new Error(`HTTP ${resp.status} ${resp.statusText}`);
            }
            const rawText = await resp.text();
            await this.importPredictionsTextOnActive({
                text: rawText,
                modelName: params.modelName || 'External HTTP Endpoint',
                architecture: params.architecture || 'Remote Inference API',
                version: 'http-1.0',
            });
        }
        catch (err) {
            this.setStatus(`Endpoint request failed: ${err instanceof Error ? err.message : String(err)}`, 'danger');
        }
    }
    async importExternalVisualManifest(rawJson) {
        try {
            const rows = JSON.parse(rawJson);
            if (!Array.isArray(rows) || rows.length === 0) {
                throw new Error('Expected a non-empty JSON array of visual items.');
            }
            const samples = rows.map((row, idx) => {
                const base = buildManualComposition({
                    type: 'simple',
                    attribute1: 'External',
                    object1: `Item${idx + 1}`,
                    depth: row.depth ?? 2,
                    seed: 42 + idx,
                });
                base.id = row.id || `ext_vis_${idx + 1}`;
                base.expression = row.expression || `Visual Stimulus #${idx + 1}`;
                base.groundTruth = row.groundTruth || base.groundTruth;
                base.benchmarkId = 'benchmark_d_visual';
                if (row.imageDataUrl) {
                    base.visualSpec = {
                        width: 256,
                        height: 160,
                        items: [],
                        dataUrl: row.imageDataUrl,
                    };
                }
                return base;
            });
            const exp = await this.ensureActiveExperiment();
            const split = await buildControlledSplit({
                name: exp.name,
                samples,
                strategy: exp.splitStrategy,
                scenario: exp.scenario,
                seed: exp.randomSeed,
            });
            const updated = {
                ...exp,
                updatedAt: new Date().toISOString(),
                benchmarkId: 'benchmark_d_visual',
                dataset: split,
                datasetHash: split.datasetHash,
                datasetSize: samples.length,
                evaluations: [],
                executionStatus: 'dataset_ready',
            };
            await saveExperimentToDb(updated);
            const experiments = await loadAllExperimentsFromDb();
            this.emit({
                experiments,
                activeExperimentId: updated.id,
                statusMessage: `Imported ${samples.length} visual composition stimuli.`,
                statusTone: 'ok',
            });
            this.recomputeDiagnostics(updated);
        }
        catch (err) {
            this.setStatus(err instanceof Error ? err.message : String(err), 'danger');
        }
    }
    async duplicateExperiment(id) {
        const src = this.state.experiments.find((e) => e.id === id);
        if (!src)
            return;
        const now = new Date().toISOString();
        const copy = {
            ...JSON.parse(JSON.stringify(src)),
            id: `exp_${Date.now()}_copy`,
            name: `${src.name} (Copy)`,
            createdAt: now,
            updatedAt: now,
        };
        await saveExperimentToDb(copy);
        const experiments = await loadAllExperimentsFromDb();
        this.emit({
            experiments,
            activeExperimentId: copy.id,
            statusMessage: `Duplicated experiment "${src.name}".`,
            statusTone: 'ok',
        });
        this.recomputeDiagnostics(copy);
    }
    requestDeleteExperiment(id) {
        this.emit({ pendingDeleteId: id });
    }
    async confirmDeleteExperiment(id) {
        await deleteExperimentFromDb(id);
        const experiments = await loadAllExperimentsFromDb();
        const nextActive = this.state.activeExperimentId === id ? (experiments[0]?.id ?? null) : this.state.activeExperimentId;
        this.emit({
            experiments,
            activeExperimentId: nextActive,
            pendingDeleteId: null,
            statusMessage: this.state.lang === 'fa' ? 'آزمایش حذف شد.' : 'Experiment removed from database.',
            statusTone: 'info',
        });
        this.recomputeDiagnostics(this.getActiveExperiment());
    }
    async verifyActiveBundle() {
        const exp = this.getActiveExperiment();
        if (!exp)
            return;
        const bundle = await buildReproducibilityBundle(exp);
        const verification = await verifyReproducibilityBundle(bundle);
        this.emit({ lastBundle: bundle, bundleVerification: verification });
    }
    async runVerificationSuite() {
        const summary = await runFullVerificationSuite();
        this.emit({
            lastTestSummary: summary,
            statusMessage: this.state.lang === 'fa'
                ? `آزمون اعتبارسنجی: ${summary.passed} از ${summary.total} موفق (${summary.passPercent}%)`
                : `QA Verification Suite: ${summary.passed}/${summary.total} passed (${summary.passPercent}%).`,
            statusTone: summary.allPassed ? 'ok' : 'danger',
        });
    }
    async exportBackup() {
        return exportFullBackupJson();
    }
    async restoreBackup(raw) {
        try {
            const count = await restoreBackupJson(raw);
            const experiments = await loadAllExperimentsFromDb();
            this.emit({
                experiments,
                activeExperimentId: experiments[0]?.id ?? null,
                statusMessage: this.state.lang === 'fa'
                    ? `${count} آزمایش از فایل پشتیبان بازیابی شد.`
                    : `Restored ${count} experiments from backup.`,
                statusTone: 'ok',
            });
            this.recomputeDiagnostics(this.getActiveExperiment());
        }
        catch (err) {
            this.setStatus(err instanceof Error ? err.message : String(err), 'danger');
        }
    }
}
export const appStore = new CglStore();
