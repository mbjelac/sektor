import p5 from "p5";
import { parseCommands } from "../../../shared/parseCommands";
import { applyCommands, withoutDepthWrites } from "../../../shared/applyCommands";
import { drawFloor, drawFloorWireframe } from "../../../shared/drawFloor";
import { BLOCK_SIZE } from "../../../shared/constants";
import { BuildingDefinition } from "./buildings/parseBuildingDefinitions";
import { drawSeaBed, drawSeaSurface } from "./sea.ui";

const THUMBNAIL_WIDTH = 100;
const THUMBNAIL_HEIGHT = 70;

// A building is shown by a picture of it standing on its floor, wherever it is offered or told of.
export interface BuildingThumbnail {
  building: BuildingDefinition;
  canvasContainer: HTMLElement;
}

// A browser lends out only so many WebGL canvases at once, and one canvas per building in the
// toolbar took so many of them that the map lost its own canvas and went blank. Every thumbnail is
// therefore drawn on one single canvas, one building after another, and each drawing is kept as a
// picture, which never has to change once it is taken. The canvas is handed back once the last
// building has been drawn on it, and whoever asked for the pictures is told they are all there.
export function drawBuildingThumbnails(thumbnails: BuildingThumbnail[], onDrawn?: () => void) {
  if (thumbnails.length === 0) {
    onDrawn?.();
    return;
  }

  new p5((sketch: p5) => {
    let thumbnailCanvas: HTMLCanvasElement;

    sketch.setup = () => {
      const canvas = sketch.createCanvas(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT, sketch.WEBGL);
      canvas.parent(offscreenCanvasContainer());
      thumbnailCanvas = canvas.elt as HTMLCanvasElement;
      const viewWidth = THUMBNAIL_WIDTH / 0.7;
      const viewHeight = viewWidth * THUMBNAIL_HEIGHT / THUMBNAIL_WIDTH;
      sketch.ortho(-viewWidth / 2, viewWidth / 2, -viewHeight / 2, viewHeight / 2);

      const cameraDistance = 800;
      const cameraAngleY = Math.PI / 4;
      const cameraAngleX = Math.PI / 6;
      const cameraX = cameraDistance * Math.sin(cameraAngleY) * Math.cos(cameraAngleX);
      const cameraY = -cameraDistance * Math.sin(cameraAngleX);
      const cameraZ = cameraDistance * Math.cos(cameraAngleY) * Math.cos(cameraAngleX);
      sketch.camera(cameraX, cameraY, cameraZ, 0, 0, 0, 0, 1, 0);
      sketch.noLoop();
    };

    sketch.draw = () => {
      for (const thumbnail of thumbnails) {
        // Every building is drawn on the canvas the one before it was drawn on, so each of them
        // starts from the state the canvas was set up in, and its picture is taken before the
        // next building paints over it.
        sketch.push();
        drawBuildingThumbnail(sketch, thumbnail.building);
        sketch.pop();
        keepThumbnailAsImage(thumbnailCanvas, thumbnail.canvasContainer);
      }
      onDrawn?.();

      // Giving up the canvas waits until the frame it was drawn in is over, so that p5 is done
      // with the sketch before the sketch is taken away from it.
      setTimeout(() => {
        releaseWebGlContext(thumbnailCanvas);
        sketch.remove();
      }, 0);
    };
  });
}

// The one canvas the thumbnails are drawn on shows none of them in the end, so it is kept out of
// sight while it is being drawn on.
function offscreenCanvasContainer(): HTMLElement {
  const container = document.createElement("div");
  container.style.position = "absolute";
  container.style.left = "-9999px";
  document.body.appendChild(container);
  return container;
}

function drawBuildingThumbnail(sketch: p5, building: BuildingDefinition) {
  sketch.clear();
  sketch.ambientLight(60);
  sketch.pointLight(255, 255, 255, 2 * BLOCK_SIZE, -3 * BLOCK_SIZE, -2 * BLOCK_SIZE);
  sketch.noStroke();

  sketch.translate(0, BLOCK_SIZE * 0.15, 0);
  if (building.properties.showFloor === false) {
    drawFloorWireframe(sketch, BLOCK_SIZE);
  } else if (building.properties.marine) {
    drawSeaBed(sketch);
  } else {
    drawFloor(sketch, BLOCK_SIZE, [162, 220, 134]);
  }
  const commands = parseCommands(building.renderingCodes[0]);
  applyCommands(sketch, commands);
  if (building.properties.showFloor !== false && building.properties.marine) {
    drawStillSeaSurface(sketch);
  }
}

// A marine building is shown standing on the sea, so the player can tell it goes nowhere else. The
// water is drawn as it is on the map: its surface is laid over the bed and the building writing no
// depth, so what reaches under the water is seen through it, but without the glints: a thumbnail is
// a still picture, and the waves would only be caught at one moment.
function drawStillSeaSurface(sketch: p5) {
  withoutDepthWrites(sketch, () => drawSeaSurface(sketch));
}

function keepThumbnailAsImage(thumbnailCanvas: HTMLCanvasElement, canvasContainer: HTMLElement) {
  const thumbnailImage = document.createElement("img");
  thumbnailImage.className = "building-thumbnail";
  thumbnailImage.width = THUMBNAIL_WIDTH;
  thumbnailImage.height = THUMBNAIL_HEIGHT;
  thumbnailImage.src = thumbnailCanvas.toDataURL();
  canvasContainer.appendChild(thumbnailImage);
}

// Taking the canvas out of the page leaves the browser to free its WebGL context whenever it gets
// around to it, which is too late for the canvases waiting for one, so the context is given up
// explicitly.
function releaseWebGlContext(thumbnailCanvas: HTMLCanvasElement) {
  const webGlContext = thumbnailCanvas.getContext("webgl2") ?? thumbnailCanvas.getContext("webgl");
  if (!webGlContext) return;
  webGlContext.getExtension("WEBGL_lose_context")?.loseContext();
}
