import { useState, useEffect, useMemo, useRef } from "react";
import { Stage, Layer, Line } from "react-konva";
import useImage from "use-image";
import { useMapState } from "./../helper/useMapState";
import { getContrastingTokenFrameColor } from "../helper/tokenFrameColor";
import { MapService } from "../../../services/MapService";
import MapBackground from "./MapBackground";
import PlacedAsset from "./PlacedAsset";
import "../Map.css";

const MIN_MAP_ZOOM = 0.5;
const MAX_MAP_ZOOM = 3;
const MAP_ZOOM_STEP = 0.1;
const MAP_BASE_SCALE = 1.6;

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
  const [isLockMode, setIsLockMode] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [assetPendingDelete, setAssetPendingDelete] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [canvasSize, setCanvasSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const stageRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const panPointerRef = useRef(null);
  const resolvedMapState = sharedMapState === undefined ? mapState : sharedMapState;
  const BACKEND_BASE_URL = "http://localhost:8080";
  const fullImageUrl = resolvedMapState?.backgroundPath
    ? `${BACKEND_BASE_URL}${resolvedMapState.backgroundPath}`
    : null;
  const [mapImage] = useImage(fullImageUrl || "", "anonymous");

  useEffect(() => {
    if (!isLobbyMode || !canvasContainerRef.current) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.max(1, Math.floor(entry.contentRect.width));
      const height = Math.max(1, Math.floor(entry.contentRect.height));
      setCanvasSize((currentSize) =>
        currentSize.width === width && currentSize.height === height
          ? currentSize
          : { width, height },
      );
    });
    observer.observe(canvasContainerRef.current);
    return () => observer.disconnect();
  }, [isLobbyMode]);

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
  const mapSampleContext = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = mapWidth;
    canvas.height = mapHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.fillStyle = "#f0f0f0";
    context.fillRect(0, 0, mapWidth, mapHeight);
    if (mapImage) context.drawImage(mapImage, 0, 0, mapWidth, mapHeight);
    return context;
  }, [mapImage, mapWidth, mapHeight]);
  const tokenFrameColors = useMemo(() => {
    if (!mapSampleContext) return new Map();

    return new Map(placedAssets
      .filter((item) => item.tokenType)
      .map((item) => {
        const widthInCells = item.widthInCells || 4;
        const heightInCells = item.heightInCells || 4;
        const radius = Math.max(
          0,
          (Math.min(widthInCells, heightInCells) * grid) / 2 - 1,
        );
        const frameColor = getContrastingTokenFrameColor(
          mapSampleContext,
          (item.gridX + 0.5) * grid,
          (item.gridY + 0.5) * grid,
          radius,
        );
        return [item.instanceId, frameColor];
      })
      .filter(([, frameColor]) => frameColor));
  }, [mapSampleContext, placedAssets, grid]);
  const stageScale = isLobbyMode ? zoom * MAP_BASE_SCALE : 1;
  const frameX = (canvasSize.width - mapWidth) / 2;
  const frameY = (canvasSize.height - mapHeight) / 2;
  const stageOffsetX = canvasSize.width * (1 - stageScale) / 2 + panOffset.x;
  const stageOffsetY = canvasSize.height * (1 - stageScale) / 2 + panOffset.y;

  const changeZoom = (change) => {
    setZoom((currentZoom) => Math.min(
      MAX_MAP_ZOOM,
      Math.max(MIN_MAP_ZOOM, Number((currentZoom + change).toFixed(2))),
    ));
  };

  const handleMapWheel = (event) => {
    if (!isLobbyMode || event.evt.deltaY === 0) return;
    event.evt.preventDefault();
    changeZoom(event.evt.deltaY < 0 ? MAP_ZOOM_STEP : -MAP_ZOOM_STEP);
  };

  const handleStageMouseDown = (event) => {
    if (isLobbyMode && event.evt.button === 1) {
      event.evt.preventDefault();
      panPointerRef.current = { x: event.evt.clientX, y: event.evt.clientY };
      setIsPanning(true);
      return;
    }
    checkDeselect(event);
  };

  useEffect(() => {
    if (!isPanning) return undefined;

    const handleMouseMove = (event) => {
      const previousPointer = panPointerRef.current;
      if (!previousPointer) return;
      setPanOffset((currentOffset) => ({
        x: currentOffset.x + event.clientX - previousPointer.x,
        y: currentOffset.y + event.clientY - previousPointer.y,
      }));
      panPointerRef.current = { x: event.clientX, y: event.clientY };
    };

    const stopPanning = () => {
      panPointerRef.current = null;
      setIsPanning(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopPanning);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopPanning);
    };
  }, [isPanning]);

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
        isLocked: Boolean(obj.isLocked),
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
            isLocked: Boolean(item.isLocked),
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
      setAssetPendingDelete(item);
    } else if (isLockMode) {
      const updated = placedAssets.map((asset) =>
        asset.instanceId === instanceId
          ? { ...asset, isLocked: !asset.isLocked }
          : asset,
      );
      setPlacedAssets(updated);
      if (isLobbyMode) onStateChange?.(updated);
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

  const handleConfirmDelete = () => {
    if (!assetPendingDelete || !canModifyItem(assetPendingDelete)) {
      setAssetPendingDelete(null);
      return;
    }

    const updated = placedAssets.filter(
      (asset) => asset.instanceId !== assetPendingDelete.instanceId,
    );
    setPlacedAssets(updated);
    if (isLobbyMode) onStateChange?.(updated);
    if (!canEditAll && !updated.some((asset) =>
      asset.tokenType === "CHARACTER" && asset.ownerUserId === currentUserId,
    )) {
      setIsDeleteMode(false);
    }
    if (selectedInstanceId === assetPendingDelete.instanceId) {
      setSelectedInstanceId(null);
    }
    setAssetPendingDelete(null);
  };

  const handleChangeOrder = (direction) => {
    if (!selectedInstanceId) return;

    const index = placedAssets.findIndex((item) => item.instanceId === selectedInstanceId);
    if (index === -1 || !canModifyItem(placedAssets[index])) return;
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
  const selectedAsset = placedAssets.find((item) => item.instanceId === selectedInstanceId);
  const canUseDeleteMode = canEditAll || placedAssets.some((item) =>
    item.tokenType === "CHARACTER" && item.ownerUserId === currentUserId,
  );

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
    const canvasX = event.clientX - bounds.left;
    const canvasY = event.clientY - bounds.top;
    const x = (canvasX - stageOffsetX) / stageScale;
    const y = (canvasY - stageOffsetY) / stageScale;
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

  return (
    <div onMouseDown={handleOutsideClick}>
      <div
        className={isLobbyMode ? "lobby-map-controls" : undefined}
        style={isLobbyMode ? undefined : { top: 10, right: 10, zIndex: 10, position: "relative" }}
      >
        {isLobbyMode && (
          <div className="lobby-map-zoom-controls" role="group" aria-label="Map zoom controls">
            <button type="button" onClick={() => changeZoom(-MAP_ZOOM_STEP)} disabled={zoom <= MIN_MAP_ZOOM} aria-label="Zoom out">
              −
            </button>
            <span aria-live="polite">{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => changeZoom(MAP_ZOOM_STEP)} disabled={zoom >= MAX_MAP_ZOOM} aria-label="Zoom in">
              +
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPanOffset({ x: 0, y: 0 });
              }}
              disabled={zoom === 1 && panOffset.x === 0 && panOffset.y === 0}
            >
              Reset
            </button>
          </div>
        )}
        <button
          className="btn btn-success"
          onClick={handleSaveMapState}
          disabled={saving || !resolvedMapState}
          style={{ marginLeft: "8px" }}
        >
          {saving ? "Saving..." : isLobbyMode ? "Save and Sync" : "Save State"}
        </button>
        {canUseDeleteMode && (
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
        )}
        {!isLobbyMode && (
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
        )}
        {selectedAsset && canModifyItem(selectedAsset) && !isDeleteMode && !isLockMode && (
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
        ref={canvasContainerRef}
        className={isLobbyMode ? `lobby-map-canvas${isPanning ? " is-panning" : ""}` : undefined}
        title={isLobbyMode ? "Scroll to zoom; use the middle mouse button to pan" : undefined}
        onDragOver={(event) => { if (isLobbyMode) event.preventDefault(); }}
        onDrop={handleDrop}
        style={isLobbyMode ? undefined : { position: "absolute", inset: 0, zIndex: 0 }}
      >
        <Stage
          ref={stageRef}
          width={canvasSize.width}
          height={canvasSize.height}
          scaleX={stageScale}
          scaleY={stageScale}
          x={stageOffsetX}
          y={stageOffsetY}
          onMouseDown={handleStageMouseDown}
          onTouchStart={checkDeselect}
          onWheel={handleMapWheel}
        >
          <Layer>
            <MapBackground
              frameX={frameX}
              frameY={frameY}
              mapWidth={mapWidth}
              mapHeight={mapHeight}
              mapImage={mapImage}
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
                frameColor={tokenFrameColors.get(item.instanceId)}
                frameX={frameX}
                frameY={frameY}
                grid={grid}
                isSelected={
                  !isDeleteMode &&
                  !isLockMode &&
                  canModifyItem(item) &&
                  !item.isLocked &&
                  item.instanceId === selectedInstanceId
                }
                isLocked={Boolean(item.isLocked)}
                draggable={canModifyItem(item)}
                onSelect={() => handleAssetClick(item.instanceId)}
                onUpdateAsset={handleUpdateAsset}
              />
            ))}
          </Layer>
        </Stage>
      </div>
      {assetPendingDelete && (
        <div
          className="map-delete-confirm-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAssetPendingDelete(null);
          }}
        >
          <section
            className="map-delete-confirm-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="map-delete-confirm-title"
            aria-describedby="map-delete-confirm-description"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setAssetPendingDelete(null);
              } else if (event.key === "Tab") {
                const buttons = event.currentTarget.querySelectorAll("button:not(:disabled)");
                const firstButton = buttons[0];
                const lastButton = buttons[buttons.length - 1];
                if (event.shiftKey && document.activeElement === firstButton) {
                  event.preventDefault();
                  lastButton.focus();
                } else if (!event.shiftKey && document.activeElement === lastButton) {
                  event.preventDefault();
                  firstButton.focus();
                }
              }
            }}
          >
            <h2 id="map-delete-confirm-title">Remove from map?</h2>
            <p id="map-delete-confirm-description">
              <strong>{assetPendingDelete.name || "This item"}</strong> will be removed from this map.
            </p>
            <div className="map-delete-confirm-actions">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setAssetPendingDelete(null)}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
              >
                Remove from map
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
