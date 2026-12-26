import './styles/index.css';
import modelMap from './content/model-map.json';
import { App } from './ui/app.js';

const app = new App();
app.init();

let currentScene = null;

async function startScene() {
  // A WebGL context cannot be re-created on the same canvas after some driver
  // failures, so replace the canvas element before a retry.
  if (currentScene) {
    currentScene.dispose();
    currentScene = null;
    const oldCanvas = app.dom.canvas;
    const freshCanvas = oldCanvas.cloneNode(false);
    freshCanvas.removeAttribute('style');
    oldCanvas.replaceWith(freshCanvas);
    app.dom.canvas = freshCanvas;
  }

  app.dismissModelErrorForRetry();

  try {
    // Three.js and the bike model load in a separate chunk so the shell,
    // library and search are usable while the 3D viewer starts up.
    const { BikeScene } = await import('./scene/bikeScene.js');
    const scene = new BikeScene({
      canvas: app.dom.canvas,
      labelLayer: app.dom.labelLayer,
      store: app.store,
      modelMap,
      partNames: new Map(app.repo.parts.map((part) => [part.id, part.name])),
      onPartClick: (partId) => {
        app.selectPart(partId, { source: 'canvas', focus: false });
      },
      onEmptyClick: () => {
        app.handleCanvasEmptyClick();
      },
      onContextLost: () => {
        app.handleModelError(
          'The 3D view was interrupted by the graphics driver. Your repair library and search still work; try again to reload the model.'
        );
      },
    });
    currentScene = scene;
    await scene.init();
    if (currentScene !== scene) return;
    app.attachScene(scene);
  } catch (error) {
    console.error('[VeloLab] The 3D scene could not start:', error);
    currentScene = null;
    app.handleModelError();
  }
}

app.onRetryModel = () => {
  startScene();
};

startScene();
