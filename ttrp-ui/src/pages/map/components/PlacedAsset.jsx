import { useRef, useEffect } from "react";
import { Circle, Group, Image, Transformer } from "react-konva";
import useImage from "use-image";
import { resolveTokenImageUrl } from "../../../services/TokenImageService";

const TOKEN_FRAME_COLOR = "#98643b";
const TOKEN_BACKGROUND_COLOR = "#24130d";
const TOKEN_FRAME_WIDTH = 2;

export default function PlacedAsset({
  item,
  frameColor = TOKEN_FRAME_COLOR,
  frameX,
  frameY,
  grid,
  isSelected,
  draggable = true,
  isLocked = false,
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

  const widthInCells = item.widthInCells || 4;
  const heightInCells = item.heightInCells || 4;
  const itemWidth = widthInCells * grid;
  const itemHeight = heightInCells * grid;
  const tokenDiameter = Math.min(itemWidth, itemHeight);
  const tokenRadius = Math.max(0, tokenDiameter / 2 - TOKEN_FRAME_WIDTH / 2);
  const imageWidth = item.tokenType ? tokenDiameter : itemWidth;
  const imageHeight = item.tokenType ? tokenDiameter : itemHeight;
  const imageCrop = item.tokenType && image
    ? image.width > image.height
      ? {
        cropX: (image.width - image.height) / 2,
        cropY: 0,
        cropWidth: image.height,
        cropHeight: image.height,
      }
      : {
        cropX: 0,
        cropY: (image.height - image.width) / 2,
        cropWidth: image.width,
        cropHeight: image.width,
      }
    : {};

  // Center-based positioning (offsetX/Y makes rotation spin around the center of the image)
  const centerX = frameX + item.gridX * grid + grid / 2;
  const centerY = frameY + item.gridY * grid + grid / 2;

  const handleDragEnd = (event) => {
    const relX = event.target.x() - frameX;
    const relY = event.target.y() - frameY;
    const gridX = Math.floor(relX / grid);
    const gridY = Math.floor(relY / grid);
    const snappedCenterX = frameX + gridX * grid + grid / 2;
    const snappedCenterY = frameY + gridY * grid + grid / 2;

    onUpdateAsset(item.instanceId, { gridX, gridY });
    event.target.to({
      x: snappedCenterX,
      y: snappedCenterY,
      duration: 0.1,
    });
  };

  const handleTransformEnd = () => {
    const node = shapeRef.current;
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);

    const newWidthInCells = Math.max(1, Math.round((node.width() * scaleX) / grid));
    const newHeightInCells = Math.max(1, Math.round((node.height() * scaleY) / grid));
    const gridX = Math.floor((node.x() - frameX) / grid);
    const gridY = Math.floor((node.y() - frameY) / grid);

    onUpdateAsset(item.instanceId, {
      gridX,
      gridY,
      widthInCells: newWidthInCells,
      heightInCells: newHeightInCells,
      rotation: node.rotation(),
    });
  };

  const assetProps = {
    ref: shapeRef,
    x: centerX,
    y: centerY,
    width: itemWidth,
    height: itemHeight,
    offsetX: itemWidth / 2,
    offsetY: itemHeight / 2,
    rotation: item.rotation || 0,
    draggable: draggable && !isLocked,
    onClick: onSelect,
    onTap: onSelect,
    onDragEnd: handleDragEnd,
    onTransformEnd: handleTransformEnd,
  };

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer().batchDraw();
    }
  }, [isSelected]);

  return (
    <>
      {item.tokenType ? (
        <Group {...assetProps}>
          <Circle
            x={itemWidth / 2}
            y={itemHeight / 2}
            radius={tokenRadius}
            fill={TOKEN_BACKGROUND_COLOR}
          />
          <Group
            clipFunc={(context) => {
              context.beginPath();
              context.arc(itemWidth / 2, itemHeight / 2, tokenRadius, 0, Math.PI * 2);
              context.closePath();
            }}
          >
            <Image
              image={image}
              x={(itemWidth - imageWidth) / 2}
              y={(itemHeight - imageHeight) / 2}
              width={imageWidth}
              height={imageHeight}
              {...imageCrop}
            />
          </Group>
          <Circle
            x={itemWidth / 2}
            y={itemHeight / 2}
            radius={tokenRadius}
            stroke={frameColor}
            strokeWidth={TOKEN_FRAME_WIDTH}
            listening={false}
          />
        </Group>
      ) : (
        <Image {...assetProps} image={image} />
      )}

      {isSelected && !isLocked && (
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