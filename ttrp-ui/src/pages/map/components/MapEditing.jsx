import React, { useState, useEffect } from "react";
import { Stage, Layer, Line } from "react-konva";
import { useMapState } from "./../helper/useMapState";
import MapBackground from "./MapBackground";
import PlacedAsset from "./PlacedAsset";
import "../Map.css";

export default function MapEditing({
  selectedMap,
  placedAssets,
  setPlacedAssets,
}) {
  const [mapName, setMapName] = useState("");
  const { mapState, loading, fetchMapState, clearMapState } = useMapState();
  const [selectedInstanceId, setSelectedInstanceId] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const BACKEND_BASE_URL = "http://localhost:8080";

  // Load or clear map whenever the user selects/deletes a map in MapList
  useEffect(() => {
    if (selectedMap) {
      setMapName(selectedMap.name);
      fetchMapState(selectedMap.name);
    } else {
      setMapName("");
      clearMapState?.();
      setPlacedAssets([]);
      setSelectedInstanceId(null);
    }
  }, [selectedMap]);

  const grid = mapState?.gridSize || 40;
  const columns = mapState?.columns || 32;
  const rows = mapState?.rows || 18;
  const mapWidth = columns * grid;
  const mapHeight = rows * grid;
  const frameX = 0;
  const frameY = 0;

  useEffect(() => {
    if (mapState && mapState.objects && Array.isArray(mapState.objects)) {
      const sortedObjects = [...mapState.objects].sort(
        (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0),
      );

      const loadedAssets = sortedObjects.map((obj, index) => ({
        instanceId: Date.now() + index,
        assetId: obj.assetId || obj.id || obj.asset?.id,
        name: obj.name || "Asset",
        assetPath: obj.assetPath || obj.backgroundPath,
        gridX: obj.gridX,
        gridY: obj.gridY,
        widthInCells: obj.widthInCells || 4,
        heightInCells: obj.heightInCells || 4,
        rotation: obj.rotation || 0,
        zIndex: obj.zIndex ?? index,
        isLocked: Boolean(obj.isLocked),
      }));
      setPlacedAssets(loadedAssets);
      setSelectedInstanceId(null);
    }
  }, [mapState, setPlacedAssets]);

  const linesA = [];
  const linesB = [];
  for (let i = 0; i <= mapWidth / grid; i++) {
    const x = frameX + i * grid;
    linesA.push(
      <Line
        key={`v-${i}`}
        strokeWidth={1}
        stroke={"black"}
        opacity={0.4}
        points={[x, frameY, x, frameY + mapHeight]}
      />,
    );
  }
  for (let i = 0; i <= mapHeight / grid; i++) {
    const y = frameY + i * grid;
    linesB.push(
      <Line
        key={`h-${i}`}
        strokeWidth={1}
        stroke={"black"}
        opacity={0.4}
        points={[frameX, y, frameX + mapWidth, y]}
      />,
    );
  }

  const handleUpdateAsset = (instanceId, updates) => {
    setPlacedAssets((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId ? { ...item, ...updates } : item,
      ),
    );
  };

  const handleAssetClick = (instanceId) => {
    const clicked = placedAssets.find((i) => i.instanceId === instanceId);
    if (!clicked?.isLocked) {
      setSelectedInstanceId(instanceId);
    }
  };

  const handleDeleteAsset = (instanceId) => {
    setPlacedAssets((prev) =>
      prev.filter((item) => item.instanceId !== instanceId),
    );
    if (selectedInstanceId === instanceId) {
      setSelectedInstanceId(null);
    }
    setContextMenu(null);
  };

  const handleToggleLock = (instanceId) => {
    setPlacedAssets((prev) =>
      prev.map((item) =>
        item.instanceId === instanceId
          ? { ...item, isLocked: !item.isLocked }
          : item,
      ),
    );
    if (selectedInstanceId === instanceId) {
      setSelectedInstanceId(null);
    }
    setContextMenu(null);
  };

  const handleChangeOrder = (instanceId, direction) => {
    setPlacedAssets((prev) => {
      const index = prev.findIndex((item) => item.instanceId === instanceId);
      if (index === -1) return prev;

      const updated = [...prev];
      const [selectedItem] = updated.splice(index, 1);

      if (direction === "front") {
        updated.push(selectedItem);
      } else if (direction === "back") {
        updated.unshift(selectedItem);
      }

      return updated.map((item, idx) => ({ ...item, zIndex: idx }));
    });
    setContextMenu(null);
  };

  const checkDeselect = (e) => {
    const clickedStage = e.target === e.target.getStage();
    const clickedGridLine = e.target.className === "Line";
    setContextMenu(null);
    const clickedBackground =
      e.target.attrs.id === "map-background" ||
      e.target.getLayer()?.index === 0;

    if (clickedStage || clickedGridLine || clickedBackground) {
      setSelectedInstanceId(null);
    }
  };

  const handleOutsideClick = (e) => {
    if (!e.target.closest(".asset-context-menu")) {
      setContextMenu(null);
    }
    if (!e.target.closest("button") && !e.target.closest(".konvajs-content")) {
      setSelectedInstanceId(null);
    }
  };

  const handleAssetContextMenu = (e, item) => {
    e.evt.preventDefault();
    setContextMenu({
      x: e.evt.clientX,
      y: e.evt.clientY,
      item,
    });
  };

  const fullImageUrl = mapState?.backgroundPath
    ? `${BACKEND_BASE_URL}${mapState.backgroundPath}`
    : null;

  return (
    <div onMouseDown={handleOutsideClick}>
      <div className="d-flex align-items-center justify-content-center">
        <Stage
          width={mapWidth}
          height={mapHeight}
          onMouseDown={checkDeselect}
          onTouchStart={checkDeselect}
        >
          <Layer>
            <MapBackground
              frameX={frameX}
              frameY={frameY}
              mapWidth={mapWidth}
              mapHeight={mapHeight}
              mapImageSrc={fullImageUrl}
            />
          </Layer>
          <Layer>
            {linesA}
            {linesB}
          </Layer>
          <Layer>
            {placedAssets.map((item) => (
              <PlacedAsset
                key={item.instanceId}
                item={item}
                frameX={frameX}
                frameY={frameY}
                grid={grid}
                isSelected={
                  !item.isLocked && item.instanceId === selectedInstanceId
                }
                isLocked={Boolean(item.isLocked)}
                onSelect={() => handleAssetClick(item.instanceId)}
                onUpdateAsset={handleUpdateAsset}
                onContextMenu={handleAssetContextMenu}
              />
            ))}
          </Layer>
        </Stage>
        {contextMenu && (
          <div
            className="asset-context-menu card p-2 d-flex flex-column gap-1"
            style={{
              position: "fixed",
              top: contextMenu.y,
              left: contextMenu.x,
              zIndex: 1000,
              minWidth: "150px",
            }}
          >
            <button
              className="btn btn-outline-danger"
              onClick={() => handleDeleteAsset(contextMenu.item.instanceId)}
            >
              Delete
            </button>
            <button
              className="btn btn-outline-primary"
              onClick={() => handleToggleLock(contextMenu.item.instanceId)}
            >
              {contextMenu.item.isLocked ? "Unlock" : "Lock"}
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() =>
                handleChangeOrder(contextMenu.item.instanceId, "front")
              }
            >
              Bring to Front
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() =>
                handleChangeOrder(contextMenu.item.instanceId, "back")
              }
            >
              Send to Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
