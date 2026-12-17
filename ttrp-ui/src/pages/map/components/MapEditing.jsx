import React, { useState, useEffect } from "react";
import { Stage, Layer, Line } from "react-konva";
import { useMapState } from "./../helper/useMapState";
import { MapService } from "../../../services/MapService";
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
  const [saving, setSaving] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState(null);
  const [isLockMode, setIsLockMode] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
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

  const handleSaveMapState = async () => {
    if (!mapState?.id) return;

    const payload = {
      mapId: mapState.id,
      mapObjects: placedAssets.map((item, idx) => ({
        assetId: item.assetId ?? item.id,
        gridX: item.gridX,
        gridY: item.gridY,
        widthInCells: item.widthInCells || 4,
        heightInCells: item.heightInCells || 4,
        rotation: item.rotation || 0,
        zIndex: idx,
        isLocked: Boolean(item.isLocked),
      })),
    };

    try {
      setSaving(true);
      await MapService.saveMapState(payload);
      alert("Map state saved successfully!");
    } catch (err) {
      console.error("Failed to save map state:", err);
      alert("Error saving map state.");
    } finally {
      setSaving(false);
    }
  };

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
    if (isDeleteMode) {
      setPlacedAssets((prev) =>
        prev.filter((item) => item.instanceId !== instanceId),
      );
      if (selectedInstanceId === instanceId) {
        setSelectedInstanceId(null);
      }
    } else if (isLockMode) {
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
    } else {
      const clicked = placedAssets.find((i) => i.instanceId === instanceId);
      if (!clicked?.isLocked) {
        setSelectedInstanceId(instanceId);
      }
    }
  };

  const handleChangeOrder = (direction) => {
    if (!selectedInstanceId) return;

    setPlacedAssets((prev) => {
      const index = prev.findIndex(
        (item) => item.instanceId === selectedInstanceId,
      );
      if (index === -1) return prev;

      const updated = [...prev];
      const [selectedItem] = updated.splice(index, 1);

      if (direction === "front") {
        updated.push(selectedItem);
      } else if (direction === "back") {
        updated.unshift(selectedItem);
      } else if (direction === "forward") {
        const newIndex = Math.min(updated.length, index + 1);
        updated.splice(newIndex, 0, selectedItem);
      } else if (direction === "backward") {
        const newIndex = Math.max(0, index - 1);
        updated.splice(newIndex, 0, selectedItem);
      }

      return updated;
    });
  };

  const checkDeselect = (e) => {
    const clickedStage = e.target === e.target.getStage();
    const clickedGridLine = e.target.className === "Line";
    const clickedBackground =
      e.target.attrs.id === "map-background" ||
      e.target.getLayer()?.index === 0;

    if (clickedStage || clickedGridLine || clickedBackground) {
      setSelectedInstanceId(null);
    }
  };

  const handleOutsideClick = (e) => {
    if (!e.target.closest("button") && !e.target.closest(".konvajs-content")) {
      setSelectedInstanceId(null);
    }
  };

  const fullImageUrl = mapState?.backgroundPath
    ? `${BACKEND_BASE_URL}${mapState.backgroundPath}`
    : null;

  return (
    <div onMouseDown={handleOutsideClick}>
      <div className="d-flex align-items-center justify-content-center">
        <button
          className="btn btn-success"
          onClick={handleSaveMapState}
          disabled={saving || !mapState}
          style={{ marginLeft: "8px" }}
        >
          {saving ? "Saving..." : "Save State"}
        </button>
        <button
          className={isDeleteMode ? "btn btn-danger" : "btn btn-outline-danger"}
          onClick={() => {
            setIsDeleteMode((prev) => !prev);
            setIsLockMode(false);
            setSelectedInstanceId(null);
          }}
          style={{ marginLeft: "8px" }}
        >
          {isDeleteMode ? "Delete Mode: ON (Click asset)" : "Delete Mode"}
        </button>
        <button
          className={isLockMode ? "btn btn-primary" : "btn btn-outline-primary"}
          onClick={() => {
            setIsLockMode((prev) => !prev);
            setIsDeleteMode(false);
            setSelectedInstanceId(null);
          }}
          style={{ marginLeft: "8px" }}
        >
          {isLockMode ? "Lock Mode: ON (Click asset)" : "Lock Mode"}
        </button>
        {selectedInstanceId && !isDeleteMode && (
          <>
            <button
              className="btn btn-secondary"
              onClick={() => handleChangeOrder("front")}
              style={{ marginLeft: "8px" }}
            >
              Bring to Front
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() => handleChangeOrder("forward")}
              style={{ marginLeft: "4px" }}
            >
              Bring Forward
            </button>
            <button
              className="btn btn-outline-secondary"
              onClick={() => handleChangeOrder("backward")}
              style={{ marginLeft: "4px" }}
            >
              Send Backward
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => handleChangeOrder("back")}
              style={{ marginLeft: "4px" }}
            >
              Send to Back
            </button>
          </>
        )}
      </div>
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
                  !isDeleteMode &&
                  !item.isLocked &&
                  item.instanceId === selectedInstanceId
                }
                isLocked={Boolean(item.isLocked)}
                onSelect={() => handleAssetClick(item.instanceId)}
                onUpdateAsset={handleUpdateAsset}
              />
            ))}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
