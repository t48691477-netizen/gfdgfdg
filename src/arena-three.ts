import { ArenaThreeEngine } from './three/engine';

declare global {
  interface Window {
    ArenaThree?: {
      createEngine: (canvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) => ArenaThreeEngine;
    };
  }
}

window.ArenaThree = {
  createEngine: (canvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) =>
    new ArenaThreeEngine(canvas, hudCanvas),
};
