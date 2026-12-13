import { buildManualComposition } from './engines-composition.js';
import { SeededRNG } from './engines-prng.js';
import { normalizePredictionString } from './engines-systematicity.js';
export const FORMAL_RELATIONS = [
    {
        key: 'above_below',
        forward: 'above',
        inverse: 'below',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'above(A, B) ⟺ below(B, A); transitive & irreflexive',
    },
    {
        key: 'before_after',
        forward: 'before',
        inverse: 'after',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'before(A, B) ⟺ after(B, A); strict temporal order',
    },
    {
        key: 'larger_smaller',
        forward: 'larger',
        inverse: 'smaller',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'larger(A, B) ⟺ smaller(B, A); strict size order',
    },
    {
        key: 'inside_outside',
        forward: 'inside',
        inverse: 'outside',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'inside(A, B) ⇒ outside(B, A); containment hierarchy',
    },
    {
        key: 'connected_disconnected',
        forward: 'connected',
        inverse: 'disconnected',
        symmetric: true,
        transitive: false,
        antisymmetric: false,
        formalLaw: 'connected(A, B) ⟺ connected(B, A); negation is disconnected(A, B)',
    },
    {
        key: 'near_far',
        forward: 'near',
        inverse: 'far',
        symmetric: true,
        transitive: false,
        antisymmetric: false,
        formalLaw: 'near(A, B) ⟺ near(B, A); inverse polarity is far(A, B)',
    },
    {
        key: 'parent_child',
        forward: 'parent_of',
        inverse: 'child_of',
        symmetric: false,
        transitive: false,
        antisymmetric: true,
        formalLaw: 'parent_of(A, B) ⟺ child_of(B, A); direct ancestor edge',
    },
    {
        key: 'cause_effect',
        forward: 'causes',
        inverse: 'caused_by',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'causes(A, B) ⟺ caused_by(B, A); directed causal DAG',
    },
    {
        key: 'part_whole',
        forward: 'part_of',
        inverse: 'whole_of',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'part_of(A, B) ⟺ whole_of(B, A); mereological parthood',
    },
    {
        key: 'ordered_gt_lt',
        forward: 'greater_than',
        inverse: 'less_than',
        symmetric: false,
        transitive: true,
        antisymmetric: true,
        formalLaw: 'greater_than(A, B) ⟺ less_than(B, A); total/partial order',
    },
];
export function findRelationSpec(relToken) {
    return FORMAL_RELATIONS.find((r) => r.forward === relToken || r.inverse === relToken);
}
/**
 * Computes formal expected inverse/symmetric relation query for a directional or symmetric fact.
 */
export function invertRelationExpression(entityA, relation, entityB) {
    const spec = findRelationSpec(relation);
    if (!spec) {
        return {
            expression: `${entityB} inv(${relation}) ${entityA}`,
            groundTruth: `REL:inv(${relation})(${entityB},${entityA})`,
            relationUsed: relation,
        };
    }
    if (spec.symmetric) {
        return {
            expression: `${entityB} ${relation} ${entityA}`,
            groundTruth: `REL:${relation}(${entityB},${entityA})`,
            relationUsed: relation,
        };
    }
    const flipped = relation === spec.forward ? spec.inverse : spec.forward;
    return {
        expression: `${entityB} ${flipped} ${entityA}`,
        groundTruth: `REL:${flipped}(${entityB},${entityA})`,
        relationUsed: flipped,
    };
}
export function generateRelationalSuite(params) {
    const rng = new SeededRNG(params.seed);
    const trainEntities = ['Alpha', 'Beta', 'Gamma', 'Delta'];
    const testEntities = ['Epsilon', 'Zeta', 'Theta', 'Kappa'];
    const attrs = ['Chrome', 'Ice', 'Obsidian', 'Steel'];
    const train = [];
    const test = [];
    const half = Math.max(4, Math.floor(params.count / 2));
    for (let i = 0; i < half; i++) {
        const spec = FORMAL_RELATIONS[i % FORMAL_RELATIONS.length];
        const e1 = trainEntities[i % trainEntities.length];
        const e2 = trainEntities[(i + 1) % trainEntities.length];
        const s = buildManualComposition({
            type: 'object_relation',
            attribute1: rng.pick(attrs),
            attribute2: rng.pick(attrs),
            object1: e1,
            object2: e2,
            relation: spec.forward,
            depth: 3,
            seed: params.seed,
        });
        s.id = `rel_tr_${i}_${s.canonicalHash}`;
        s.benchmarkId = 'benchmark_b_relational';
        s.split = 'train';
        train.push(s);
    }
    for (let i = 0; i < params.count - half; i++) {
        const spec = FORMAL_RELATIONS[i % FORMAL_RELATIONS.length];
        const e1 = testEntities[i % testEntities.length];
        const e2 = testEntities[(i + 1) % testEntities.length];
        const useInverse = Boolean(params.includeReversals && i % 2 === 1);
        const rel = useInverse ? spec.inverse : spec.forward;
        const isMultiHop = Boolean(params.includeMultiHop && spec.transitive && i % 3 === 0);
        const s = buildManualComposition({
            type: isMultiHop ? 'multi_relational' : 'object_relation',
            attribute1: rng.pick(attrs),
            attribute2: rng.pick(attrs),
            object1: e1,
            object2: e2,
            relation: rel,
            depth: isMultiHop ? 5 : 3,
            seed: params.seed,
        });
        s.id = `rel_te_${i}_${s.canonicalHash}`;
        s.benchmarkId = 'benchmark_b_relational';
        s.split = 'test';
        s.scenario = useInverse ? 'novel_relation' : 'novel_component';
        test.push(s);
    }
    return { train, test };
}
export function evaluateRelations(samples, predictions) {
    const predMap = new Map(predictions.map((p) => [p.sampleId, p]));
    const stats = new Map();
    for (const r of FORMAL_RELATIONS) {
        stats.set(r.key, { total: 0, correct: 0, revTested: 0, revPassed: 0 });
    }
    let totalEvaluated = 0;
    let totalCorrect = 0;
    let reversalTotal = 0;
    let reversalCorrect = 0;
    let multiHopTotal = 0;
    let multiHopCorrect = 0;
    let trainRelCorrect = 0;
    let trainRelTotal = 0;
    let testRelCorrect = 0;
    let testRelTotal = 0;
    for (const sample of samples) {
        if (sample.relationsUsed.length === 0)
            continue;
        const p = predMap.get(sample.id);
        const correct = Boolean(p && p.parsedValid && normalizePredictionString(p.predicted) === normalizePredictionString(sample.groundTruth));
        totalEvaluated++;
        if (correct)
            totalCorrect++;
        if (sample.split === 'train') {
            trainRelTotal++;
            if (correct)
                trainRelCorrect++;
        }
        else {
            testRelTotal++;
            if (correct)
                testRelCorrect++;
        }
        if (sample.compositionType === 'multi_relational' || sample.depth >= 5) {
            multiHopTotal++;
            if (correct)
                multiHopCorrect++;
        }
        for (const relTok of sample.relationsUsed) {
            const spec = findRelationSpec(relTok);
            if (!spec)
                continue;
            const entry = stats.get(spec.key);
            entry.total++;
            if (correct)
                entry.correct++;
            if (relTok === spec.inverse || sample.scenario === 'novel_relation') {
                reversalTotal++;
                entry.revTested++;
                if (correct) {
                    reversalCorrect++;
                    entry.revPassed++;
                }
            }
        }
    }
    const byRelation = FORMAL_RELATIONS.map((spec) => {
        const s = stats.get(spec.key);
        return {
            relation: spec.key,
            total: s.total,
            correct: s.correct,
            accuracy: s.total > 0 ? s.correct / s.total : 0,
            reversalTested: s.revTested,
            reversalPassed: s.revPassed,
        };
    });
    const relationAccuracy = totalEvaluated > 0 ? totalCorrect / totalEvaluated : 0;
    const reversalAccuracy = reversalTotal > 0 ? reversalCorrect / reversalTotal : relationAccuracy;
    const multiHopAccuracy = multiHopTotal > 0 ? multiHopCorrect / multiHopTotal : relationAccuracy;
    const trainAcc = trainRelTotal > 0 ? trainRelCorrect / trainRelTotal : relationAccuracy;
    const testAcc = testRelTotal > 0 ? testRelCorrect / testRelTotal : relationAccuracy;
    const relationalTransferScore = trainAcc > 1e-6 ? testAcc / trainAcc : testAcc;
    // Consistency: 1 - variance across relation-type accuracies
    const populated = byRelation.filter((b) => b.total > 0).map((b) => b.accuracy);
    const meanRel = populated.length > 0 ? populated.reduce((a, b) => a + b, 0) / populated.length : 0;
    const varRel = populated.length > 1
        ? populated.reduce((acc, a) => acc + (a - meanRel) ** 2, 0) / populated.length
        : 0;
    const relationConsistency = Math.max(0, 1 - Math.sqrt(varRel));
    return {
        totalEvaluated,
        relationAccuracy,
        relationConsistency,
        reversalAccuracy,
        multiHopAccuracy,
        relationalTransferScore,
        byRelation,
    };
}
