import * as xb from 'xrblocks';
import { CglSpatialScene } from './xr-CglSpatialScene.js';
const VOID_SIMULATOR_MANIFEST = `data:application/json,${encodeURIComponent(JSON.stringify({
    name: 'VOID CINEMA Laboratory',
    objects: [],
}))}`;
export async function initCglXrStage(callbacks) {
    const spatialScene = new CglSpatialScene(callbacks);
    const options = new xb.Options();
    options.setAppTitle('CGL — Compositional Generalization Laboratory');
    options.setAppDescription('Scientific instrument for systematic, relational, and structural compositional generalization.');
    // Keep 100% offline-compatible VR void background without external CDN room GLBs
    options.enableVR();
    options.enableReticles();
    options.enableHands();
    // Disable automatic full-screen XRButtonWrapper and simulator side panels so VOID CINEMA UI owns the viewport
    options.xrButton.enabled = false;
    options.enableSimulator = true;
    options.simulator.environments = [{ name: 'VOID CINEMA', manifestPath: VOID_SIMULATOR_MANIFEST }];
    options.simulator.activeEnvironmentIndex = 0;
    options.simulator.simulatorSettingsPanel.enabled = false;
    options.simulator.instructions.enabled = false;
    options.simulator.handPosePanel.enabled = false;
    options.simulator.defaultMode = xb.SimulatorMode.USER;
    const xrRoot = document.getElementById('cgl-xr-root');
    if (xrRoot) {
        const canvas = document.createElement('canvas');
        canvas.id = 'cgl-xr-canvas';
        xrRoot.appendChild(canvas);
        options.canvas = canvas;
    }
    xb.add(spatialScene);
    await xb.init(options);
    return spatialScene;
}
export async function tryEnterImmersiveXr() {
    try {
        const mgr = xb.core.webXRSessionManager;
        if (mgr && mgr.isXRSupported()) {
            await mgr.startSession();
            return { ok: true, message: 'WebXR session started.' };
        }
        await xb.core.startSimulator();
        return { ok: true, message: 'WebXR device unavailable; XR Blocks Simulator started.' };
    }
    catch (err) {
        return {
            ok: false,
            message: err instanceof Error ? err.message : String(err),
        };
    }
}
