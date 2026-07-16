"use client";

import { forwardRef, type PointerEventHandler } from "react";

export interface DrawingCanvasProps {
  onPointerDown?: PointerEventHandler<HTMLCanvasElement>;
  onPointerMove?: PointerEventHandler<HTMLCanvasElement>;
  onPointerUp?: PointerEventHandler<HTMLCanvasElement>;
  onPointerCancel?: PointerEventHandler<HTMLCanvasElement>;
}

export const DrawingCanvas = forwardRef<HTMLCanvasElement, DrawingCanvasProps>(
  function DrawingCanvas(
    { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
    ref,
  ) {
    return (
      <div className="draw-stage" id="drawStage">
        <div className="canvas-meta" aria-hidden="true">
          <span>Drawing canvas</span>
          <span>900 × 540</span>
        </div>
        <div className="canvas-surface">
          <canvas
            ref={ref}
            id="drawCanvas"
            width={900}
            height={540}
            aria-label="Draw the prompted national flag here"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          />
        </div>
      </div>
    );
  },
);

DrawingCanvas.displayName = "DrawingCanvas";
