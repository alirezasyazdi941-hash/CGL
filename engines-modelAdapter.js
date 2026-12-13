import { SeededRNG } from './engines-prng.js';
export function createDefaultModelMetadata(overrides) {
    return {
        id: overrides?.id ?? `mdl_${Date.now()}`,
        name: overrides?.name ?? 'User Evaluated Model',
        version: overrides?.version ?? '1.0',
        architecture: overrides?.architecture ?? 'Transformer / Custom',
        parameterCount: overrides?.parameterCount ?? 'Unspecified',
        trainingInfo: overrides?.trainingInfo ?? 'Controlled training split',
        inferenceConfig: overrides?.inferenceConfig ?? 'Greedy / Deterministic',
        temperature: overrides?.temperature ?? 0,
        promptTemplate: overrides?.promptTemplate ?? 'Expression -> Canonical Binding/Relation Form',
        executionEnvironment: overrides?.executionEnvironment ?? 'Browser / External Import',
        isDemonstration: overrides?.isDemonstration ?? false,
    };
}
function splitCsvLine(line) {
    const result = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
                cur += '"';
                i++;
            }
            else {
                inQuotes = !inQuotes;
            }
        }
        else if (ch === ',' && !inQuotes) {
            result.push(cur);
            cur = '';
        }
        else {
            cur += ch;
        }
    }
    result.push(cur);
    return result.map((s) => s.trim());
}
export function parsePredictionsFromText(params) {
    const { rawText, format, modelId, samples, isDemonstration = false } = params;
    const sampleIds = new Set(samples.map((s) => s.id));
    const warnings = [];
    const records = [];
    let invalidCount = 0;
    const pushParsed = (sampleId, predicted, rawOutput) => {
        const sid = typeof sampleId === 'string' ? sampleId.trim() : '';
        const predStr = typeof predicted === 'string' ? predicted.trim() : predicted != null ? String(predicted) : '';
        if (!sid || !sampleIds.has(sid)) {
            invalidCount++;
            return;
        }
        const parsedValid = predStr.length > 0 && predStr !== 'null' && predStr !== 'undefined';
        records.push({
            sampleId: sid,
            modelId,
            predicted: predStr,
            rawOutput: rawOutput ?? predStr,
            parsedValid,
            parseError: parsedValid ? undefined : 'Empty or unparseable prediction string',
            isDemonstration,
        });
    };
    if (format === 'json') {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) {
            for (const item of parsed) {
                if (item && typeof item === 'object') {
                    const obj = item;
                    pushParsed(obj.sampleId ?? obj.id, obj.predicted ?? obj.prediction ?? obj.output, JSON.stringify(obj));
                }
                else {
                    invalidCount++;
                }
            }
        }
        else if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
                pushParsed(k, v);
            }
        }
        else {
            throw new Error('JSON predictions must be an array of {sampleId, predicted} or a map.');
        }
    }
    else if (format === 'jsonl') {
        const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
        for (const line of lines) {
            try {
                const obj = JSON.parse(line);
                pushParsed(obj.sampleId ?? obj.id, obj.predicted ?? obj.prediction ?? obj.output, line);
            }
            catch {
                invalidCount++;
            }
        }
    }
    else {
        const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
        if (lines.length === 0)
            throw new Error('CSV input is empty.');
        const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
        const idIdx = header.findIndex((h) => h === 'sampleid' || h === 'sample_id' || h === 'id');
        const predIdx = header.findIndex((h) => h === 'predicted' || h === 'prediction' || h === 'output');
        const startRow = idIdx !== -1 && predIdx !== -1 ? 1 : 0;
        const useIdCol = idIdx !== -1 ? idIdx : 0;
        const usePredCol = predIdx !== -1 ? predIdx : 1;
        for (let r = startRow; r < lines.length; r++) {
            const cols = splitCsvLine(lines[r]);
            if (cols.length < 2) {
                invalidCount++;
                continue;
            }
            pushParsed(cols[useIdCol], cols[usePredCol], lines[r]);
        }
    }
    if (invalidCount > 0) {
        warnings.push(`${invalidCount} rows could not be matched to active dataset sample IDs or failed parsing.`);
    }
    if (records.length < samples.length) {
        warnings.push(`Missing predictions for ${samples.length - records.length} of ${samples.length} samples.`);
    }
    return {
        records,
        matchedCount: records.length,
        invalidCount,
        warnings,
    };
}
export function exportPredictionsToCsv(samples, predictions) {
    const predMap = new Map(predictions.map((p) => [p.sampleId, p]));
    const esc = (s) => `"${s.replace(/"/g, '""')}"`;
    const rows = ['sampleId,split,depth,expression,groundTruth,predicted'];
    for (const s of samples) {
        const p = predMap.get(s.id);
        rows.push([s.id, s.split ?? 'test', String(s.depth), esc(s.expression), esc(s.groundTruth), esc(p?.predicted ?? '')].join(','));
    }
    return rows.join('\n');
}
/**
 * Executes a user-supplied Local JavaScript Predictor function safely over each sample.
 */
export function runLocalJsAdapter(params) {
    // User supplies a pure function body receiving `sample` and returning string prediction
    const fn = new Function('sample', `"use strict";\n${params.codeBody}`);
    return params.samples.map((sample) => {
        const t0 = performance.now();
        try {
            const out = fn(sample);
            const predicted = typeof out === 'string' ? out : JSON.stringify(out ?? '');
            return {
                sampleId: sample.id,
                modelId: params.modelId,
                predicted,
                rawOutput: predicted,
                latencyMs: Number((performance.now() - t0).toFixed(3)),
                parsedValid: predicted.trim().length > 0,
                isDemonstration: false,
            };
        }
        catch (err) {
            return {
                sampleId: sample.id,
                modelId: params.modelId,
                predicted: '',
                rawOutput: '',
                latencyMs: Number((performance.now() - t0).toFixed(3)),
                parsedValid: false,
                parseError: err instanceof Error ? err.message : String(err),
                isDemonstration: false,
            };
        }
    });
}
/**
 * Generates deterministic DEMONSTRATION predictions for Quick Experiment or model comparison illustration.
 * Clearly tagged isDemonstration = true so demonstration outputs can never masquerade as real model runs.
 */
export function generateDemonstrationPredictions(params) {
    const rng = new SeededRNG(params.seed);
    const isMem = params.profile === 'memorization_heavy';
    const isSwapper = params.profile === 'attribute_swapper';
    const model = {
        id: isMem
            ? 'demo_memorizer_v1'
            : isSwapper
                ? 'demo_attr_swapper_v1'
                : 'demo_compositional_v1',
        name: isMem
            ? '[DEMONSTRATION] Surface Memorization Baseline'
            : isSwapper
                ? '[DEMONSTRATION] Attribute-Swapper Baseline'
                : '[DEMONSTRATION] Structured Compositional Baseline',
        version: 'demo-1.0',
        architecture: isMem
            ? 'Seq2Seq No-Hierarchy (Demo)'
            : isSwapper
                ? 'Bag-of-Attributes Classifier (Demo)'
                : 'Tree-Aware Relational Encoder (Demo)',
        parameterCount: isMem ? '12M (Demo Profile)' : '24M (Demo Profile)',
        trainingInfo: 'Synthetic demonstration profile for laboratory walkthrough',
        inferenceConfig: 'Deterministic seed-coupled demo prediction',
        temperature: 0,
        promptTemplate: 'Canonical Grounding',
        executionEnvironment: 'Local Browser Demonstration Generator',
        isDemonstration: true,
    };
    const predictions = params.samples.map((sample) => {
        const pCorrect = isSwapper
            ? sample.split === 'train'
                ? 0.92
                : 0.28
            : isMem
                ? sample.split === 'train'
                    ? 0.94
                    : Math.max(0.18, 0.56 - (sample.depth - 1) * 0.09)
                : sample.split === 'train'
                    ? 0.93
                    : Math.max(0.45, 0.88 - (sample.depth - 1) * 0.06);
        const roll = rng.next();
        if (roll < pCorrect) {
            return {
                sampleId: sample.id,
                modelId: model.id,
                predicted: sample.groundTruth,
                rawOutput: sample.groundTruth,
                parsedValid: true,
                isDemonstration: true,
            };
        }
        // Produce realistic compositional failure modes (attribute swap, relation inversion, or structural truncation)
        let corrupt = sample.groundTruth;
        if (sample.relationsUsed.length > 0 && corrupt.includes(sample.relationsUsed[0])) {
            const rel = sample.relationsUsed[0];
            const flipped = rel === 'above' ? 'below' : rel === 'before' ? 'after' : 'far';
            corrupt = corrupt.replace(rel, flipped);
        }
        else if (sample.primitives.length >= 2) {
            const a = sample.primitives[0];
            const b = sample.primitives[1];
            corrupt = corrupt.replace(a, '__TMP__').replace(b, a).replace('__TMP__', b);
            if (corrupt === sample.groundTruth) {
                corrupt = `ENTITY:${sample.primitives[1] ?? 'Unknown'}|ATTR:${sample.primitives[0] ?? 'Unknown'}`;
            }
        }
        else {
            corrupt = 'INVALID_BINDING';
        }
        return {
            sampleId: sample.id,
            modelId: model.id,
            predicted: corrupt,
            rawOutput: corrupt,
            parsedValid: true,
            isDemonstration: true,
        };
    });
    return { model, predictions };
}
