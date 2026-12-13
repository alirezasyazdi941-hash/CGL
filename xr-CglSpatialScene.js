import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as xb from 'xrblocks';
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
class CompositionalNodeMesh extends xb.MeshScript {
    constructor(geometry, material, nodeLabel, baseColor, onSelectCb) {
        super(geometry, material);
        this.hovered = false;
        this.nodeLabel = nodeLabel;
        this.baseColor = baseColor;
        this.onSelectCb = onSelectCb;
        this.name = `CGL Primitive: ${nodeLabel}`;
    }
    onObjectHoverStart(event) {
        this.hovered = true;
        this.material.emissive.setHex(0x8fd8ff);
        this.material.emissiveIntensity = 0.45;
        event.stopPropagation();
    }
    onObjectHoverEnd(event) {
        this.hovered = false;
        this.material.emissive.setHex(0x12202b);
        this.material.emissiveIntensity = 0.12;
        event.stopPropagation();
    }
    onObjectSelectStart(event) {
        event.stopGlobalPropagation();
        this.material.emissive.setHex(0xe4f4ff);
        this.material.emissiveIntensity = 0.85;
        this.onSelectCb?.(this.nodeLabel);
        event.stopPropagation();
    }
    onObjectSelectEnd(event) {
        this.material.emissive.setHex(this.hovered ? 0x8fd8ff : 0x12202b);
        this.material.emissiveIntensity = this.hovered ? 0.45 : 0.12;
        event.stopPropagation();
    }
}
export class CglSpatialScene extends xb.Script {
    constructor(callbacks = {}) {
        super();
        this.sculptureGroup = new THREE.Group();
        this.primitiveNodes = [];
        this.envRenderTarget = null;
        this.samplesQueue = [];
        this.sampleCursor = 0;
        this.activeDepth = 3;
        this.spatialHudVisible = false;
        this.targetOffsetX = 0.48;
        this.elapsed = 0;
        this.disposables = [];
        this.callbacks = callbacks;
    }
    init() {
        const scene = xb.core.scene;
        scene.background = new THREE.Color(0x04070b);
        scene.fog = new THREE.FogExp2(0x04070b, 0.12);
        const renderer = xb.core.renderer;
        if (renderer && 'toneMapping' in renderer) {
            renderer.toneMapping = THREE.ACESFilmicToneMapping;
            renderer.toneMappingExposure = 1.12;
            if (typeof THREE.PMREMGenerator === 'function' && 'getContext' in renderer) {
                try {
                    const pmrem = new THREE.PMREMGenerator(renderer);
                    const roomEnv = new RoomEnvironment();
                    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
                    scene.environment = this.envRenderTarget.texture;
                    roomEnv.dispose();
                    pmrem.dispose();
                }
                catch {
                    // Graceful fallback if serializer/WebGPU backend lacks PMREMGenerator support
                }
            }
        }
        this.setupLighting();
        this.buildCompositionalSculpture();
        this.buildSpatialCard();
    }
    setupLighting() {
        const hemi = new THREE.HemisphereLight(0xcdebff, 0x04070b, 1.35);
        const key = new THREE.DirectionalLight(0xe4f4ff, 2.4);
        key.position.set(2.2, 3.6, 2.5);
        const rim = new THREE.DirectionalLight(0x8fd8ff, 1.85);
        rim.position.set(-2.6, 1.4, -2.0);
        const under = new THREE.PointLight(0x8fd8ff, 0.9, 6);
        under.position.set(0, 0.6, -1.2);
        this.add(hemi, key, rim, under);
    }
    buildCompositionalSculpture() {
        this.sculptureGroup.name = 'VOID CINEMA Compositional Topology';
        this.sculptureGroup.position.set(this.targetOffsetX, 1.46, -1.55);
        this.sculptureGroup.xb = { manipulation: true };
        this.add(this.sculptureGroup);
        // 1. Central Iridescent Chrome Octahedron Core
        const coreGeo = new THREE.OctahedronGeometry(0.16, 0);
        const coreMat = new THREE.MeshPhysicalMaterial({
            color: 0x12202b,
            metalness: 0.96,
            roughness: 0.12,
            iridescence: 0.85,
            iridescenceIOR: 1.45,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            emissive: 0x0a1c29,
            emissiveIntensity: 0.35,
        });
        this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
        this.coreMesh.name = 'Core Structural Anchor';
        this.sculptureGroup.add(this.coreMesh);
        this.disposables.push(coreGeo, coreMat);
        // 2. Outer Wireframe Geodesic Reference Shell
        const cageGeo = new THREE.IcosahedronGeometry(0.28, 1);
        const cageMat = new THREE.MeshBasicMaterial({
            color: 0x8fd8ff,
            wireframe: true,
            transparent: true,
            opacity: 0.16,
        });
        this.cageMesh = new THREE.Mesh(cageGeo, cageMat);
        this.cageMesh.xb = { pointerEvents: 'none' };
        this.sculptureGroup.add(this.cageMesh);
        this.disposables.push(cageGeo, cageMat);
        // 3 & 4. Dual Precision Orbital Rings
        const ring1Geo = new THREE.TorusGeometry(0.46, 0.0045, 16, 96);
        const ring1Mat = new THREE.MeshStandardMaterial({
            color: 0x8fd8ff,
            metalness: 0.9,
            roughness: 0.18,
            emissive: 0x8fd8ff,
            emissiveIntensity: 0.35,
        });
        this.ringPrimary = new THREE.Mesh(ring1Geo, ring1Mat);
        this.ringPrimary.rotation.x = Math.PI * 0.36;
        this.ringPrimary.xb = { pointerEvents: 'none' };
        this.sculptureGroup.add(this.ringPrimary);
        const ring2Geo = new THREE.TorusGeometry(0.62, 0.0035, 16, 112);
        const ring2Mat = new THREE.MeshStandardMaterial({
            color: 0xcdebff,
            metalness: 0.85,
            roughness: 0.25,
            transparent: true,
            opacity: 0.55,
        });
        this.ringSecondary = new THREE.Mesh(ring2Geo, ring2Mat);
        this.ringSecondary.rotation.y = Math.PI * 0.28;
        this.ringSecondary.rotation.x = -Math.PI * 0.22;
        this.ringSecondary.xb = { pointerEvents: 'none' };
        this.sculptureGroup.add(this.ringSecondary);
        this.disposables.push(ring1Geo, ring1Mat, ring2Geo, ring2Mat);
        // 5..10. Six Distinct Primitive Compositional Nodes (varying roughness/metalness)
        const nodeSpecs = [
            { label: 'Object', geo: new THREE.BoxGeometry(0.085, 0.085, 0.085), color: 0xe4f4ff, rough: 0.14 },
            { label: 'Attribute', geo: new THREE.IcosahedronGeometry(0.056, 0), color: 0x8fd8ff, rough: 0.22 },
            { label: 'Relation', geo: new THREE.TorusKnotGeometry(0.042, 0.014, 48, 10), color: 0xcdebff, rough: 0.1 },
            { label: 'Operator', geo: new THREE.TetrahedronGeometry(0.062, 0), color: 0x62798a, rough: 0.36 },
            { label: 'Context', geo: new THREE.DodecahedronGeometry(0.054, 0), color: 0x8fd8ff, rough: 0.28 },
            { label: 'Structure', geo: new THREE.OctahedronGeometry(0.058, 0), color: 0xe4f4ff, rough: 0.16 },
        ];
        nodeSpecs.forEach((spec, idx) => {
            const mat = new THREE.MeshPhysicalMaterial({
                color: spec.color,
                metalness: 0.92,
                roughness: spec.rough,
                clearcoat: 0.9,
                iridescence: 0.55,
                emissive: 0x12202b,
                emissiveIntensity: 0.12,
            });
            const node = new CompositionalNodeMesh(spec.geo, mat, spec.label, spec.color, (lbl) => {
                this.cardStatusText.text = `Inspected primitive: ${lbl}`;
                this.callbacks.onNodeInspected?.(lbl);
            });
            const angle = (idx / nodeSpecs.length) * Math.PI * 2;
            node.position.set(Math.cos(angle) * 0.46, Math.sin(angle * 2) * 0.14, Math.sin(angle) * 0.46);
            this.sculptureGroup.add(node);
            this.primitiveNodes.push(node);
            this.disposables.push(spec.geo, mat);
        });
        // Dynamic Interconnecting Relation Filaments (6 spokes to core + 6 ring chords = 12 segments -> 24 vertices -> 72 floats)
        const segCount = this.primitiveNodes.length * 2;
        this.relationPositions = new Float32Array(segCount * 2 * 3);
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.BufferAttribute(this.relationPositions, 3));
        const lineMat = new THREE.LineBasicMaterial({
            color: 0x8fd8ff,
            transparent: true,
            opacity: 0.52,
        });
        this.relationLines = new THREE.LineSegments(lineGeo, lineMat);
        this.relationLines.xb = { pointerEvents: 'none' };
        this.sculptureGroup.add(this.relationLines);
        this.disposables.push(lineGeo, lineMat);
    }
    buildSpatialCard() {
        this.cardTitleText = new xb.UIText({
            text: 'CGL · SPATIAL INSTRUMENT',
            style: { fontSize: 18, fontWeight: 'bold', color: '#8fd8ff', textAlign: 'center' },
        });
        this.cardExprText = new xb.UIText({
            text: 'Ready — Generate or load an experiment.',
            style: { fontSize: 16, lineHeight: 1.35, color: '#e4f4ff', textAlign: 'center' },
        });
        this.cardMetaText = new xb.UIText({
            text: 'Depth L3 · Seed 2026',
            style: { fontSize: 13, color: '#cdebff', opacity: 0.78, textAlign: 'center' },
        });
        this.cardStatusText = new xb.UIText({
            text: 'Pinch or click a 3D primitive node to inspect.',
            style: { fontSize: 13, color: '#62798a', textAlign: 'center' },
        });
        this.btnNext = new xb.UIButton({
            label: 'Next Sample',
            icon: 'skip_next',
            style: { flexGrow: 1 },
            onClick: () => this.stepSample(1),
        });
        this.btnEval = new xb.UIButton({
            label: 'Quick Eval',
            icon: 'science',
            style: { flexGrow: 1 },
            onClick: () => this.callbacks.onRequestQuickEval?.(),
        });
        this.btnExitSpatial = new xb.UIButton({
            label: 'Lab Console',
            icon: 'close',
            style: { width: '100%' },
            onClick: () => this.callbacks.onRequestExitSpatial?.(),
        });
        this.spatialCard = new xb.UICard({
            size: { width: 0.62, height: 'auto' },
            manipulation: true,
            edge: true,
            style: {
                flexDirection: 'column',
                gap: 12,
                padding: 18,
                backgroundColor: '#04070b',
                borderWidth: 1,
                borderColor: 'rgba(143, 216, 255, 0.35)',
                borderRadius: 6,
            },
            children: [
                this.cardTitleText,
                this.cardExprText,
                this.cardMetaText,
                new xb.UIPanel({
                    style: { width: '100%', flexDirection: 'row', gap: 10 },
                    children: [this.btnNext, this.btnEval],
                }),
                this.cardStatusText,
                this.btnExitSpatial,
                new xb.UIExitButton(),
            ],
        });
        this.spatialCard.position.set(0, 1.02, -1.35);
        this.spatialCard.visible = this.spatialHudVisible;
        this.add(this.spatialCard);
    }
    setSpatialHudVisible(visible, lang = 'en') {
        this.spatialHudVisible = visible;
        if (this.spatialCard) {
            this.spatialCard.visible = visible;
        }
        if (visible) {
            this.targetOffsetX = 0;
        }
        else {
            this.targetOffsetX = lang === 'fa' ? -0.48 : 0.48;
        }
    }
    setLanguageOffset(lang) {
        if (!this.spatialHudVisible) {
            this.targetOffsetX = lang === 'fa' ? -0.48 : 0.48;
        }
        this.btnNext.label = 'Next Sample';
        this.btnEval.label = 'Quick Eval';
        this.btnExitSpatial.label = 'Lab Console';
    }
    setSamples(samples) {
        this.samplesQueue = samples;
        this.sampleCursor = 0;
        if (samples.length > 0) {
            this.applySampleToScene(samples[0]);
        }
    }
    focusSample(sample) {
        this.applySampleToScene(sample);
    }
    stepSample(delta) {
        if (this.samplesQueue.length === 0)
            return;
        this.sampleCursor = (this.sampleCursor + delta + this.samplesQueue.length) % this.samplesQueue.length;
        this.applySampleToScene(this.samplesQueue[this.sampleCursor]);
    }
    applySampleToScene(sample) {
        this.activeDepth = Math.min(6, Math.max(1, sample.depth));
        this.cardExprText.text = sample.expression;
        this.cardMetaText.text = `${sample.compositionType} · Depth L${sample.depth} · ${sample.split ?? 'custom'}`;
    }
    onXRSessionStarted() {
        this.setSpatialHudVisible(true);
    }
    onXRSessionEnded() {
        this.setSpatialHudVisible(false);
    }
    update() {
        const dt = Math.min(0.05, xb.getDeltaTime() || 0.016);
        this.elapsed += dt;
        // Smoothly damp sculpture lateral offset between 2D Console mode & Spatial/XR mode
        this.sculptureGroup.position.x = THREE.MathUtils.damp(this.sculptureGroup.position.x, this.targetOffsetX, 5.5, dt);
        const depthFactor = 0.65 + this.activeDepth * 0.08;
        this.coreMesh.rotation.y += dt * 0.32;
        this.coreMesh.rotation.x = Math.sin(this.elapsed * 0.4) * 0.25;
        this.cageMesh.rotation.y -= dt * 0.18;
        this.ringPrimary.rotation.z += dt * 0.24;
        this.ringSecondary.rotation.z -= dt * 0.16;
        const count = this.primitiveNodes.length;
        const baseRadius = 0.36 * depthFactor;
        for (let i = 0; i < count; i++) {
            const node = this.primitiveNodes[i];
            const angle = (i / count) * Math.PI * 2 + this.elapsed * (0.18 + (i % 2) * 0.06);
            const elev = Math.sin(this.elapsed * 0.7 + i * 1.1) * (0.08 + this.activeDepth * 0.025);
            _targetPos.set(Math.cos(angle) * baseRadius, elev, Math.sin(angle) * baseRadius);
            node.position.lerp(_targetPos, 1 - Math.exp(-5 * dt));
            node.rotation.x += dt * 0.45;
            node.rotation.y += dt * 0.35;
        }
        // Update interconnected relation filaments (zero GC allocations)
        let ptr = 0;
        for (let i = 0; i < count; i++) {
            const a = this.primitiveNodes[i].position;
            const b = this.primitiveNodes[(i + 1) % count].position;
            // Spoke from origin core to node i
            _vecA.set(0, 0, 0);
            this.relationPositions[ptr++] = _vecA.x;
            this.relationPositions[ptr++] = _vecA.y;
            this.relationPositions[ptr++] = _vecA.z;
            this.relationPositions[ptr++] = a.x;
            this.relationPositions[ptr++] = a.y;
            this.relationPositions[ptr++] = a.z;
            // Chord from node i to node (i + 1)
            _vecB.copy(b);
            this.relationPositions[ptr++] = a.x;
            this.relationPositions[ptr++] = a.y;
            this.relationPositions[ptr++] = a.z;
            this.relationPositions[ptr++] = _vecB.x;
            this.relationPositions[ptr++] = _vecB.y;
            this.relationPositions[ptr++] = _vecB.z;
        }
        const posAttr = this.relationLines.geometry.getAttribute('position');
        posAttr.needsUpdate = true;
    }
    dispose() {
        this.envRenderTarget?.dispose();
        for (const d of this.disposables) {
            d.dispose();
        }
        this.disposables = [];
    }
}
