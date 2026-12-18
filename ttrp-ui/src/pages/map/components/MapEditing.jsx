import { useState, useEffect, useRef } from "react";
import { Stage, Layer, Line } from "react-konva";
import { useMapState } from "./../helper/useMapState";
import { MapService } from "../../../services/MapService";
import MapBackground from "./MapBackground";
import PlacedAsset from "./PlacedAsset";

export default function MapEditing({
  selectedMap,
  placedAssets,
  setPlacedAssets,
  sharedMapState,
  onSaveState,
  onStateChange,
  canEditAll = true,
  currentUserId,
  isLobbyMode = false,
}) {
  const { mapState, fetchMapState, clearMapState } = useMapState();
  const [saving, setSaving] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState(null);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const stageRef = useRef(null);
  const resolvedMapState = sharedMapState === undefined ? mapState : sharedMapState;
  const BACKEND_BASE_URL = "http://localhost:8080";

  // Load or clear map whenever the user selects/deletes a map in MapList
  useEffect(() => {
    if (sharedMapState !== undefined) {
      return;
    }
    if (selectedMap) {
      fetchMapState(selectedMap.name);
    } else {
      clearMapState?.();
      setPlacedAssets([]);
    }
  }, [selectedMap, sharedMapState, fetchMapState, clearMapState, setPlacedAssets]);

  const grid = resolvedMapState?.gridSize || 40;
  const columns = resolvedMapState?.columns || 32;
  const rows = resolvedMapState?.rows || 18;
  const mapWidth = columns * grid;
  const mapHeight = rows * grid;
  const frameX = (window.innerWidth - mapWidth) / 2;
  const frameY = (window.innerHeight - mapHeight) / 2;

  useEffect(() => {
    if (resolvedMapState && resolvedMapState.objects && Array.isArray(resolvedMapState.objects)) {
      const sortedObjects = [...resolvedMapState.objects].sort(
        (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0),
      );

      const loadedAssets = sortedObjects.map((obj, index) => ({
        instanceId: obj.instanceId || `asset-${obj.id || obj.assetId || index}`,
        assetId: obj.assetId || obj.id || obj.asset?.id,
        name: obj.name || "Asset",
        assetPath: obj.assetPath || obj.backgroundPath,
        tokenType: obj.tokenType || null,
        tokenId: obj.tokenId ?? null,
        ownerUserId: obj.ownerUserId ?? null,
        tokenUrl: obj.tokenUrl || null,
        gridX: obj.gridX,
        gridY: obj.gridY,
        widthInCells: obj.widthInCells || 4,
        heightInCells: obj.heightInCells || 4,
        rotation: obj.rotation || 0,
        zIndex: obj.zIndex ?? index,
      }));
      setPlacedAssets(loadedAssets);
    } else {
      setPlacedAssets([]);
    }
  }, [resolvedMapState, setPlacedAssets]);

  const handleSaveMapState = async () => {
    if (!resolvedMapState || (!onSaveState && !resolvedMapState.id)) return;

    try {
      setSaving(true);
      if (onSaveState) {
        await onSaveState(placedAssets);
      } else {
        const payload = {
          mapId: resolvedMapState.id,
          mapObjects: placedAssets.map((item, idx) => ({
            assetId: item.assetId ?? item.id,
            gridX: item.gridX,
            gridY: item.gridY,
            widthInCells: item.widthInCells || 4,
            heightInCells: item.heightInCells || 4,
            rotation: item.rotation || 0,
            zIndex: idx,
          })),
        };
        await MapService.saveMapState(payload);
      }
      if (!isLobbyMode) alert("Map state saved successfully!");
    } catch (err) {
      console.error("Failed to save map state:", err);
      if (!isLobbyMode) alert("Error saving map state.");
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
    const updated = placedAssets.map((item) =>
      item.instanceId === instanceId ? { ...item, ...updates } : item,
    );
    setPlacedAssets(updated);
    if (isLobbyMode) onStateChange?.(updated);
  };

  const handleAssetClick = (instanceId) => {
    const item = placedAssets.find((asset) => asset.instanceId === instanceId);
    if (!canModifyItem(item)) return;
    if (isDeleteMode) {
      const updated = placedAssets.filter((asset) => asset.instanceId !== instanceId);
      setPlacedAssets(updated);
      if (isLobbyMode) onStateChange?.(updated);
      if (selectedInstanceId === instanceId) {
        setSelectedInstanceId(null);
      }
    } else {
      setSelectedInstanceId(instanceId);
    }
  };

  const handleChangeOrder = (direction) => {
    if (!selectedInstanceId || !canEditAll) return;

    const index = placedAssets.findIndex((item) => item.instanceId === selectedInstanceId);
    if (index === -1) return;
    const updated = [...placedAssets];
    const [selectedItem] = updated.splice(index, 1);
    if (direction === "front") updated.push(selectedItem);
    else if (direction === "back") updated.unshift(selectedItem);
    else if (direction === "forward") updated.splice(Math.min(updated.length, index + 1), 0, selectedItem);
    else if (direction === "backward") updated.splice(Math.max(0, index - 1), 0, selectedItem);
    const reordered = updated.map((item, itemIndex) => ({ ...item, zIndex: itemIndex }));
    setPlacedAssets(reordered);
    if (isLobbyMode) onStateChange?.(reordered);
  };

  const canModifyItem = (item) => {
    if (!item) return false;
    if (item.tokenType) return item.ownerUserId === currentUserId;
    return canEditAll;
  };

  const handleDrop = (event) => {
    event.preventDefault();
    if (!isLobbyMode || !resolvedMapState) return;
    const rawToken = event.dataTransfer.getData("application/json");
    if (!rawToken) return;

    let token;
    try {
      token = JSON.parse(rawToken);
    } catch (error) {
      console.error("Could not read the dropped token data:", error);
      return;
    }
    if (!token || !["CHARACTER", "MONSTER"].includes(token.tokenType) || !token.tokenId || !token.tokenUrl) return;
    if (token.tokenType === "MONSTER" && !canEditAll) return;

    const bounds = stageRef.current?.container().getBoundingClientRect();
    if (!bounds) return;
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const gridX = Math.floor((x - frameX) / grid);
    const gridY = Math.floor((y - frameY) / grid);
    if (gridX < 0 || gridY < 0 || gridX >= columns || gridY >= rows) return;

    const instanceId = `token-${token.tokenType.toLowerCase()}-${token.tokenId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const next = [...placedAssets, {
      instanceId,
      assetId: null,
      name: token.name,
      assetPath: null,
      tokenType: token.tokenType,
      tokenId: Number(token.tokenId),
      ownerUserId: Number(token.ownerUserId),
      tokenUrl: token.tokenUrl,
      gridX,
      gridY,
      widthInCells: 1,
      heightInCells: 1,
      rotation: 0,
      zIndex: placedAssets.reduce((max, item) => Math.max(max, item.zIndex ?? 0), -1) + 1,
    }];
    setPlacedAssets(next);
    onStateChange?.(next);
  };

  const checkDeselect = (e) => {
    const clickedOnEmpty =
      e.target === e.target.getStage() ||
      e.target.className === "Line" ||
      e.target.attrs.id === "map-background";
    if (clickedOnEmpty) {
      setSelectedInstanceId(null);
    }
  };

  const fullImageUrl = resolvedMapState?.backgroundPath
    ? `${BACKEND_BASE_URL}${resolvedMapState.backgroundPath}`
    : null;

  return (
    <>
      <div
        className={isLobbyMode ? "lobby-map-controls" : undefined}
        style={isLobbyMode ? undefined : { top: 10, right: 10, zIndex: 10, position: "relative" }}
      >
        <button
          className="btn btn-success"
          onClick={handleSaveMapState}
          disabled={saving || !resolvedMapState}
          style={{ marginLeft: "8px" }}
        >
          {saving ? "Saving..." : isLobbyMode ? "Save and Sync" : "Save State"}
        </button>
        {canEditAll && <button
          className={isDeleteMode ? "btn btn-danger" : "btn btn-outline-danger"}
          onClick={() => {
            setIsDeleteMode((prev) => !prev);
            setSelectedInstanceId(null);
          }}
          style={{ marginLeft: "8px" }}
        >
          {isDeleteMode ? "Delete Mode: ON (Click asset)" : "Delete Mode"}
        </button>}
        {canEditAll && selectedInstanceId && !isDeleteMode && (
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

      <div
        onDragOver={(event) => { if (isLobbyMode) event.preventDefault(); }}
        onDrop={handleDrop}
        style={{ position: "fixed", inset: 0, zIndex: 0 }}
      >
        <Stage
          ref={stageRef}
          width={window.innerWidth}
          height={window.innerHeight}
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
                  !isDeleteMode && canModifyItem(item) && item.instanceId === selectedInstanceId
                }
                draggable={canModifyItem(item)}
                onSelect={() => handleAssetClick(item.instanceId)}
                onUpdateAsset={handleUpdateAsset}
              />
            ))}
          </Layer>
        </Stage>
      </div>
    </>
  );
}