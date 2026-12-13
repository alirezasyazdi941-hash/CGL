import { buildBenchmarkDataset, BENCHMARK_VERSION } from './engines-benchmarks.js';
import { generateDemonstrationPredictions } from './engines-modelAdapter.js';
import { EVALUATION_PROTOCOL_VERSION, evaluatePredictions } from './engines-systematicity.js';
const DB_NAME = 'cgl_research_db';
const DB_VERSION = 1;
const STORE_EXPERIMENTS = 'experiments';
const STORE_SETTINGS = 'settings';
function openDb() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable in this browser context'));
            return;
        }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE_EXPERIMENTS)) {
                db.createObjectStore(STORE_EXPERIMENTS, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
                db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
    });
}
export async function saveExperimentToDb(exp) {
    try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_EXPERIMENTS, 'readwrite');
            tx.objectStore(STORE_EXPERIMENTS).put(exp);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    }
    catch (err) {
        // Graceful fallback to localStorage if IndexedDB blocked
        try {
            const key = 'cgl_experiments_fallback';
            const list = loadFallbackExperiments().filter((e) => e.id !== exp.id);
            list.unshift(exp);
            localStorage.setItem(key, JSON.stringify(list.slice(0, 12)));
        }
        catch {
            console.warn('Persistence fallback failed:', err);
        }
    }
}
export async function loadAllExperimentsFromDb() {
    try {
        const db = await openDb();
        const rows = await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_EXPERIMENTS, 'readonly');
            const req = tx.objectStore(STORE_EXPERIMENTS).getAll();
            req.onsuccess = () => resolve(req.result ?? []);
            req.onerror = () => reject(req.error);
        });
        db.close();
        return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    catch {
        return loadFallbackExperiments();
    }
}
export async function deleteExperimentFromDb(id) {
    try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_EXPERIMENTS, 'readwrite');
            tx.objectStore(STORE_EXPERIMENTS).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    }
    catch {
        const list = loadFallbackExperiments().filter((e) => e.id !== id);
        localStorage.setItem('cgl_experiments_fallback', JSON.stringify(list));
    }
}
function loadFallbackExperiments() {
    try {
        const raw = localStorage.getItem('cgl_experiments_fallback');
        return raw ? JSON.parse(raw) : [];
    }
    catch {
        return [];
    }
}
export async function saveSetting(key, value) {
    try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_SETTINGS, 'readwrite');
            tx.objectStore(STORE_SETTINGS).put({ key, value });
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        db.close();
    }
    catch {
        try {
            localStorage.setItem(`cgl_setting_${key}`, JSON.stringify(value));
        }
        catch {
            // ignore
        }
    }
}
export async function loadSetting(key, defaultValue) {
    try {
        const db = await openDb();
        const res = await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_SETTINGS, 'readonly');
            const req = tx.objectStore(STORE_SETTINGS).get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        db.close();
        if (res !== undefined)
            return res.value;
    }
    catch {
        try {
            const raw = localStorage.getItem(`cgl_setting_${key}`);
            if (raw !== null)
                return JSON.parse(raw);
        }
        catch {
            // ignore
        }
    }
    return defaultValue;
}
export async function exportFullBackupJson() {
    const experiments = await loadAllExperimentsFromDb();
    const lang = await loadSetting('language', 'en');
    return JSON.stringify({
        backupFormat: 'cgl-backup-v1',
        exportedAt: new Date().toISOString(),
        language: lang,
        experiments,
    }, null, 2);
}
export async function restoreBackupJson(raw) {
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.experiments)) {
        throw new Error('Invalid backup JSON: missing experiments array.');
    }
    let count = 0;
    for (const exp of parsed.experiments) {
        if (exp && typeof exp.id === 'string' && typeof exp.name === 'string') {
            await saveExperimentToDb(exp);
            count++;
        }
    }
    return count;
}
/**
 * Runs the 100-sample Quick Experiment walkthrough (explicitly labeled DEMONSTRATION).
 */
export async function createQuickDemoExperiment(seed = 2026) {
    const dataset = await buildBenchmarkDataset({
        benchmarkId: 'benchmark_a_synthetic',
        size: 100,
        seed,
        strategy: 'composition',
        scenario: 'novel_combination',
        isDemo: true,
    });
    const allSamples = [...dataset.train, ...dataset.test];
    const memDemo = generateDemonstrationPredictions({
        samples: allSamples,
        profile: 'memorization_heavy',
        seed: seed + 1,
    });
    const sysDemo = generateDemonstrationPredictions({
        samples: allSamples,
        profile: 'systematic_balanced',
        seed: seed + 2,
    });
    const evalMem = evaluatePredictions({
        samples: allSamples,
        predictions: memDemo.predictions,
        model: memDemo.model,
        datasetId: dataset.id,
        datasetHash: dataset.datasetHash,
    });
    const evalSys = evaluatePredictions({
        samples: allSamples,
        predictions: sysDemo.predictions,
        model: sysDemo.model,
        datasetId: dataset.id,
        datasetHash: dataset.datasetHash,
    });
    const now = new Date().toISOString();
    return {
        id: `exp_quick_${seed}`,
        name: '[DEMONSTRATION] Quick Experiment — Synthetic Composition (N=100)',
        createdAt: now,
        updatedAt: now,
        benchmarkId: 'benchmark_a_synthetic',
        benchmarkVersion: BENCHMARK_VERSION,
        datasetHash: dataset.datasetHash,
        randomSeed: seed,
        hypothesis: 'Surface-memorizing baselines achieve high training accuracy but degrade sharply on held-out attribute-object combinations.',
        researchQuestion: 'How does a surface-memorizing profile compare to a structured compositional profile on 100 controlled synthetic samples?',
        splitStrategy: 'composition',
        scenario: 'novel_combination',
        maxDepth: 3,
        datasetSize: allSamples.length,
        executionStatus: 'analyzed',
        validationStatus: dataset.integrity.valid ? 'valid' : 'leakage_warning',
        dataset,
        evaluations: [evalSys, evalMem],
        protocolVersion: EVALUATION_PROTOCOL_VERSION,
        isDemonstration: true,
    };
}
