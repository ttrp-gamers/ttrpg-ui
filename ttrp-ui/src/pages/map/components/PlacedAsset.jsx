import { useRef, useEffect } from "react";
import { Image, Transformer } from "react-konva";
import useImage from "use-image";
import { resolveTokenImageUrl } from "../../../services/TokenImageService";

export default function PlacedAsset({
  item,
  frameX,
  frameY,
  grid,
  isSelected,
  draggable = true,
  onSelect,
  onUpdateAsset,
}) {
  const BACKEND_BASE_URL = "http://localhost:8080";
  const shapeRef = useRef();
  const trRef = useRef();

  const formattedPath = item.tokenUrl
    ? resolveTokenImageUrl(item.tokenUrl)
    : item.assetPath
    ? item.assetPath.startsWith("/")
      ? item.assetPath
      : `/${item.assetPath}`
    : "";

  const [image] = useImage(
    formattedPath
      ? formattedPath.startsWith("http")
        ? formattedPath
        : `${BACKEND_BASE_URL}${formattedPath}`
      : ""
  );

  // Use dynamic cell size from item (defaults to 2x2 = 80x80)
  const widthInCells = item.widthInCells || 4;
  const heightInCells = item.heightInCells || 4;
  const itemWidth = widthInCells * grid;
  const itemHeight = heightInCells * grid;

  // Center-based positioning (offsetX/Y makes rotation spin around the center of the image)
  const centerX = frameX + item.gridX * grid + grid / 2;
  const centerY = frameY + item.gridY * grid + grid / 2;

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected]);

  return (
    <>
      <Image
        ref={shapeRef}
        image={image}
        x={centerX}
        y={centerY}
        width={itemWidth}
        height={itemHeight}
        offsetX={itemWidth / 2}
        offsetY={itemHeight / 2}
        rotation={item.rotation || 0}
        draggable={draggable}
        onClick={onSelect}
        onTap={onSelect}
        onDragEnd={(e) => {
          // Calculate discrete grid cell from center point
          const relX = e.target.x() - frameX;
          const relY = e.target.y() - frameY;

          const gridX = Math.floor(relX / grid);
          const gridY = Math.floor(relY / grid);

          const snappedCenterX = frameX + gridX * grid + grid / 2;
          const snappedCenterY = frameY + gridY * grid + grid / 2;

          onUpdateAsset(item.instanceId, { gridX, gridY });

          e.target.to({
            x: snappedCenterX,
            y: snappedCenterY,
            duration: 0.1,
          });
        }}
        onTransformEnd={() => {
          const node = shapeRef.current;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();

          // Reset scale back to 1
          node.scaleX(1);
          node.scaleY(1);

          // Snap new dimensions to whole grid cells (minimum 1 cell)
          const newWidthInCells = Math.max(
            1,
            Math.round((node.width() * scaleX) / grid)
          );
          const newHeightInCells = Math.max(
            1,
            Math.round((node.height() * scaleY) / grid)
          );

          const relX = node.x() - frameX;
          const relY = node.y() - frameY;
          const gridX = Math.floor(relX / grid);
          const gridY = Math.floor(relY / grid);

          onUpdateAsset(item.instanceId, {
            gridX,
            gridY,
            widthInCells: newWidthInCells,
            heightInCells: newHeightInCells,
            rotation: node.rotation(),
          });
        }}
      />

      {isSelected && (
        <Transformer
          ref={trRef}
          flipEnabled={false}
          keepRatio={true} // Prevents stretching
          rotateEnabled={true} // Allows rotation
          enabledAnchors={[
            "top-left",
            "top-right",
            "bottom-left",
            "bottom-right",
          ]}
          boundBoxFunc={(oldBox, newBox) => {
            // Minimum size of 1 grid cell (40px)
            if (Math.abs(newBox.width) < grid || Math.abs(newBox.height) < grid) {
              return oldBox;
            }
            return newBox;
          }}
        />
      )}
    </>
  );
}