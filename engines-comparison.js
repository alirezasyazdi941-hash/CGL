import { cohensH, holmBonferroniCorrection, mcnemarTest, pairedBootstrapTest, permutationTest, } from './engines-statistics.js';
export function compareModels(runs, alpha = 0.05) {
    if (runs.length < 2) {
        return {
            compatible: false,
            datasetHash: runs[0]?.datasetHash ?? '',
            comparisons: [],
            holmCorrection: [],
            epistemicNote: 'At least two evaluated models on the same dataset protocol are required for comparison.',
        };
    }
    const baseHash = runs[0].datasetHash;
    const comparisons = [];
    const pItems = [];
    for (let i = 0; i < runs.length; i++) {
        for (let j = i + 1; j < runs.length; j++) {
            const a = runs[i];
            const b = runs[j];
            const sameDataset = a.datasetHash === b.datasetHash && a.perSampleCorrect.length === b.perSampleCorrect.length;
            const cid = `${a.id}_vs_${b.id}`;
            const label = `${a.model.name} vs ${b.model.name}`;
            if (!sameDataset) {
                comparisons.push({
                    id: cid,
                    modelAName: a.model.name,
                    modelBName: b.model.name,
                    compatibleDataset: false,
                    incompatibilityReason: 'Models were evaluated on different dataset hashes or sample counts.',
                    accA: a.overallAccuracy,
                    accB: b.overallAccuracy,
                    deltaAccuracy: a.overallAccuracy - b.overallAccuracy,
                    cohensH: cohensH(a.overallAccuracy, b.overallAccuracy),
                    mcnemar: mcnemarTest([], []),
                    pairedBootstrap: pairedBootstrapTest({ aCorrect: [], bCorrect: [] }),
                    permutation: permutationTest({ aCorrect: [], bCorrect: [] }),
                });
                continue;
            }
            const mc = mcnemarTest(a.perSampleCorrect, b.perSampleCorrect);
            const pb = pairedBootstrapTest({
                aCorrect: a.perSampleCorrect,
                bCorrect: b.perSampleCorrect,
                resamples: 1000,
                seed: 2026 + i * 31 + j,
            });
            const perm = permutationTest({
                aCorrect: a.perSampleCorrect,
                bCorrect: b.perSampleCorrect,
                permutations: 1000,
                seed: 2026 + i * 31 + j,
            });
            comparisons.push({
                id: cid,
                modelAName: a.model.name,
                modelBName: b.model.name,
                compatibleDataset: true,
                accA: a.overallAccuracy,
                accB: b.overallAccuracy,
                deltaAccuracy: a.overallAccuracy - b.overallAccuracy,
                cohensH: cohensH(a.overallAccuracy, b.overallAccuracy),
                mcnemar: mc,
                pairedBootstrap: pb,
                permutation: perm,
            });
            const primaryP = mc.applicable && mc.pValue !== null ? mc.pValue : pb.pValueTwoSided;
            pItems.push({ comparisonId: cid, label, rawPValue: primaryP });
        }
    }
    const holmCorrection = holmBonferroniCorrection(pItems, alpha);
    return {
        compatible: comparisons.every((c) => c.compatibleDataset),
        datasetHash: baseHash,
        comparisons,
        holmCorrection,
        epistemicNote: 'Visual ordering in comparison plots reflects input or sorted display order and does not by itself establish scientific superiority without significant paired tests, low leakage risk, and replicated generalization gaps.',
    };
}
