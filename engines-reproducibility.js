import { GENERATOR_VERSION } from './engines-composition.js';
import { EVALUATION_PROTOCOL_VERSION } from './engines-systematicity.js';
import { BENCHMARK_VERSION } from './engines-benchmarks.js';
import { sha256Hex } from './engines-prng.js';
export const CGL_ENGINE_VERSION = `1.0.0 (${GENERATOR_VERSION} / ${BENCHMARK_VERSION})`;
export async function buildReproducibilityBundle(experiment) {
    const { dataset, evaluations, ...expMeta } = experiment;
    const configSha256 = await sha256Hex({
        benchmarkId: experiment.benchmarkId,
        benchmarkVersion: experiment.benchmarkVersion,
        randomSeed: experiment.randomSeed,
        splitStrategy: experiment.splitStrategy,
        scenario: experiment.scenario,
        maxDepth: experiment.maxDepth,
        datasetSize: experiment.datasetSize,
        protocolVersion: experiment.protocolVersion,
    });
    const datasetSha256 = dataset
        ? await sha256Hex({
            train: dataset.train.map((s) => s.canonicalHash),
            test: dataset.test.map((s) => s.canonicalHash),
        })
        : await sha256Hex('NO_DATASET');
    const predictionsSha256 = await sha256Hex(evaluations.map((ev) => ({
        modelId: ev.model.id,
        modelName: ev.model.name,
        preds: ev.predictions.map((p) => ({ id: p.sampleId, pred: p.predicted })),
    })));
    const bundleSha256 = await sha256Hex({
        configSha256,
        datasetSha256,
        predictionsSha256,
        engineVersion: CGL_ENGINE_VERSION,
        protocolVersion: EVALUATION_PROTOCOL_VERSION,
    });
    return {
        bundleVersion: 'cgl-repro-1.0',
        engineVersion: CGL_ENGINE_VERSION,
        protocolVersion: EVALUATION_PROTOCOL_VERSION,
        prngAlgorithm: 'Mulberry32 + FNV-1a-32 seed mixing',
        createdAt: new Date().toISOString(),
        environment: {
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
            language: typeof navigator !== 'undefined' ? navigator.language : 'en',
            platform: typeof navigator !== 'undefined' ? navigator.platform : 'web',
        },
        experiment: expMeta,
        hashes: {
            configSha256,
            datasetSha256,
            predictionsSha256,
            bundleSha256,
        },
        datasetSnapshot: dataset,
        evaluationsSnapshot: evaluations,
    };
}
export async function verifyReproducibilityBundle(bundle) {
    const details = [];
    const recomputedConfig = await sha256Hex({
        benchmarkId: bundle.experiment.benchmarkId,
        benchmarkVersion: bundle.experiment.benchmarkVersion,
        randomSeed: bundle.experiment.randomSeed,
        splitStrategy: bundle.experiment.splitStrategy,
        scenario: bundle.experiment.scenario,
        maxDepth: bundle.experiment.maxDepth,
        datasetSize: bundle.experiment.datasetSize,
        protocolVersion: bundle.experiment.protocolVersion,
    });
    const configOk = recomputedConfig === bundle.hashes.configSha256;
    details.push(`Config SHA-256: ${configOk ? 'MATCH' : 'MISMATCH'}`);
    const recomputedDataset = bundle.datasetSnapshot
        ? await sha256Hex({
            train: bundle.datasetSnapshot.train.map((s) => s.canonicalHash),
            test: bundle.datasetSnapshot.test.map((s) => s.canonicalHash),
        })
        : await sha256Hex('NO_DATASET');
    const datasetOk = recomputedDataset === bundle.hashes.datasetSha256;
    details.push(`Dataset SHA-256: ${datasetOk ? 'MATCH' : 'MISMATCH'}`);
    const recomputedPreds = await sha256Hex(bundle.evaluationsSnapshot.map((ev) => ({
        modelId: ev.model.id,
        modelName: ev.model.name,
        preds: ev.predictions.map((p) => ({ id: p.sampleId, pred: p.predicted })),
    })));
    const predsOk = recomputedPreds === bundle.hashes.predictionsSha256;
    details.push(`Predictions SHA-256: ${predsOk ? 'MATCH' : 'MISMATCH'}`);
    const recomputedBundle = await sha256Hex({
        configSha256: recomputedConfig,
        datasetSha256: recomputedDataset,
        predictionsSha256: recomputedPreds,
        engineVersion: bundle.engineVersion,
        protocolVersion: bundle.protocolVersion,
    });
    const bundleOk = recomputedBundle === bundle.hashes.bundleSha256;
    details.push(`Bundle Root SHA-256: ${bundleOk ? 'MATCH' : 'MISMATCH'}`);
    return {
        verified: configOk && datasetOk && predsOk && bundleOk,
        details,
    };
}
