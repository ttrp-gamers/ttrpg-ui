import { Rect, Image } from "react-konva";

export default function MapBackground({
  frameX,
  frameY,
  mapWidth,
  mapHeight,
  frameColor = "#f0f0f0",
  mapImage,
}) {
  return (
    <>
      {/* Base Canvas Frame */}
      <Rect
        x={frameX}
        y={frameY}
        width={mapWidth}
        height={mapHeight}
        fill={frameColor}
        stroke="black"
        strokeWidth={2}
      />

      {/* Render Image Overlay using explicit frame coordinates */}
      {mapImage && (
        <Image
          image={mapImage}
          x={frameX}
          y={frameY}
          width={mapWidth}
          height={mapHeight}
        />
      )}
    </>
  );
}