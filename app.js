import { appStore } from './core-appState.js';
import { mountVoidCinemaShell } from './ui-shell.js';
async function bootstrapCgl() {
    mountVoidCinemaShell();
    await appStore.init();
    try {
        const { initCglXrStage } = await import('./xr-bootstrap.js');
        const spatialScene = await initCglXrStage({
            onNodeInspected: (label) => {
                appStore.setStatus(appStore.getState().lang === 'fa'
                    ? `گره سه‌بعدی «${label}» در صحنه فضایی بررسی شد.`
                    : `Inspected 3D compositional primitive: ${label}`, 'info');
            },
            onRequestQuickEval: () => {
                void appStore.runQuickExperiment();
            },
            onRequestExitSpatial: () => {
                appStore.setCinemaMode(false);
            },
        });
        appStore.attachSpatialScene(spatialScene);
    }
    catch (err) {
        // Graceful degradation if headless or WebGL context unavailable while keeping 2D scientific workbench operational
        console.warn('XR Blocks stage fallback:', err);
    }
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        void bootstrapCgl();
    });
}
else {
    void bootstrapCgl();
}
