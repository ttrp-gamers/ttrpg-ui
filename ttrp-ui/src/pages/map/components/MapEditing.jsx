import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Stage, Layer, Line } from "react-konva";
import useImage from "use-image";
import { useMapState } from "./../helper/useMapState";
import { getContrastingTokenFrameColor } from "../helper/tokenFrameColor";
import { MapService } from "../../../services/MapService";
import { resolveMapAssetUrl } from "../../../services/MapAssetService";
import MapBackground from "./MapBackground";
import PlacedAsset from "./PlacedAsset";
import MapEditingToolbar from "./MapEditingToolbar";
import MapDeleteConfirmation from "./MapDeleteConfirmation";
import { MAP_PAGE_FEATURES } from "./mapEditingFeatures";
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
  features: featureOverrides = MAP_PAGE_FEATURES,
}) {
  const features = { ...MAP_PAGE_FEATURES, ...featureOverrides };
  const { mapState, fetchMapState, clearMapState } = useMapState();
  const [saving, setSaving] = useState(false);
  const [selectedInstanceId, setSelectedInstanceId] = useState(null);
  const [isLockMode, setIsLockMode] = useState(false);
  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [assetPendingDelete, setAssetPendingDelete] = useState(null);
  const [tokenContextMenu, setTokenContextMenu] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ width: 1, height: 1 });
  const stageRef = useRef(null);
  const canvasContainerRef = useRef(null);
  const panPointerRef = useRef(null);
  const resolvedMapState = sharedMapState === undefined ? mapState : sharedMapState;
  const fullImageUrl = resolvedMapState?.backgroundPath
    ? resolveMapAssetUrl(resolvedMapState.backgroundPath)
    : null;
  const [mapImage] = useImage(fullImageUrl || "", "anonymous");

  useEffect(() => {
    if (!canvasContainerRef.current) return undefined;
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
  }, []);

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
  const stageScale = features.zoom ? zoom * (isLobbyMode ? MAP_BASE_SCALE : 1) : 1;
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
    if (!features.zoom || event.evt.deltaY === 0) return;
    event.evt.preventDefault();
    changeZoom(event.evt.deltaY < 0 ? MAP_ZOOM_STEP : -MAP_ZOOM_STEP);
  };

  const handleStageMouseDown = (event) => {
    if (features.pan && event.evt.button === 1) {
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
        instanceId: obj.instanceId || `asset-${index}`,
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

  const canModifyItem = useCallback((item) => {
    if (!item) return false;
    if (item.tokenType) {
      return features.moveTokens && item.ownerUserId === currentUserId;
    }
    return features.editAssets && canEditAll;
  }, [canEditAll, currentUserId, features.editAssets, features.moveTokens]);
  const canDeleteItem = useCallback((item) => {
    if (!item) return false;
    if (item.tokenType) {
      return features.deleteTokens && canModifyItem(item);
    }
    return features.editAssets && canEditAll;
  }, [canEditAll, canModifyItem, features.deleteTokens, features.editAssets]);
  const canTransformItem = (item) => (
    item?.tokenType
      ? features.transformTokens && canModifyItem(item)
      : canModifyItem(item)
  );

  const handleAssetClick = (instanceId) => {
    const item = placedAssets.find((asset) => asset.instanceId === instanceId);
    if (isDeleteMode && canDeleteItem(item)) {
      setAssetPendingDelete(item);
    } else if (isLockMode && features.lockAssets && canModifyItem(item)) {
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
      if (canModifyItem(item) && !item?.isLocked) {
        setSelectedInstanceId(instanceId);
      }
    }
  };

  const handleConfirmDelete = () => {
    if (!assetPendingDelete || !canDeleteItem(assetPendingDelete)) {
      setAssetPendingDelete(null);
      return;
    }

    const updated = placedAssets.filter(
      (asset) => asset.instanceId !== assetPendingDelete.instanceId,
    );
    setPlacedAssets(updated);
    if (isLobbyMode) onStateChange?.(updated);
    if (selectedInstanceId === assetPendingDelete.instanceId) {
      setSelectedInstanceId(null);
    }
    setAssetPendingDelete(null);
  };

  const handleChangeOrder = (direction) => {
    if (!selectedInstanceId) return;

    const index = placedAssets.findIndex((item) => item.instanceId === selectedInstanceId);
    if (index === -1 || !features.reorderAssets || !canModifyItem(placedAssets[index])) return;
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

  const selectedAsset = placedAssets.find((item) => item.instanceId === selectedInstanceId);
  const canUseDeleteMode = placedAssets.some(canDeleteItem);
  const canDuplicateSelected = Boolean(
    isLobbyMode &&
    selectedAsset?.tokenType &&
    canModifyItem(selectedAsset) &&
    !selectedAsset.isLocked,
  );
  const handleDuplicateToken = useCallback((sourceAsset) => {
    if (
      !isLobbyMode ||
      !sourceAsset?.tokenType ||
      !canModifyItem(sourceAsset) ||
      sourceAsset.isLocked
    ) return;

    const widthInCells = sourceAsset.widthInCells || 1;
    const maxGridX = Math.max(0, columns - widthInCells);
    const nextGridX = sourceAsset.gridX < maxGridX
      ? sourceAsset.gridX + 1
      : Math.max(0, sourceAsset.gridX - 1);
    let duplicateNumber = 1;
    while (placedAssets.some((item) => item.instanceId === `duplicate-${duplicateNumber}`)) {
      duplicateNumber += 1;
    }
    const next = [
      ...placedAssets,
      {
        ...sourceAsset,
        instanceId: `duplicate-${duplicateNumber}`,
        gridX: nextGridX,
        zIndex: placedAssets.reduce((max, item) => Math.max(max, item.zIndex ?? 0), -1) + 1,
      },
    ];
    setPlacedAssets(next);
    setSelectedInstanceId(`duplicate-${duplicateNumber}`);
    setTokenContextMenu(null);
    onStateChange?.(next);
  }, [
    canModifyItem,
    columns,
    isLobbyMode,
    onStateChange,
    placedAssets,
    setPlacedAssets,
  ]);

  const handleTokenContextMenu = (event, item) => {
    if (!isLobbyMode || !item?.tokenType) return;
    const canDuplicate = canModifyItem(item) && !item.isLocked;
    const canDelete = canDeleteItem(item);
    if (!canDuplicate && !canDelete) return;

    event.evt.preventDefault();
    setSelectedInstanceId(item.instanceId);
    setTokenContextMenu({
      instanceId: item.instanceId,
      x: event.evt.clientX,
      y: event.evt.clientY,
    });
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && tokenContextMenu) {
        setTokenContextMenu(null);
        return;
      }

      if (
        event.defaultPrevented ||
        event.altKey ||
        event.metaKey ||
        assetPendingDelete ||
        (event.target instanceof Element &&
          event.target.closest("input, textarea, select, button, a, [contenteditable='true']"))
      ) {
        return;
      }

      if (event.ctrlKey && event.key.toLowerCase() === "d" && canDuplicateSelected) {
        event.preventDefault();
        handleDuplicateToken(selectedAsset);
      } else if (
        isLobbyMode &&
        event.key === "Delete" &&
        selectedAsset &&
        canDeleteItem(selectedAsset)
      ) {
        event.preventDefault();
        setAssetPendingDelete(selectedAsset);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    assetPendingDelete,
    canDuplicateSelected,
    canDeleteItem,
    handleDuplicateToken,
    isLobbyMode,
    selectedAsset,
    tokenContextMenu,
  ]);

  const handleDrop = (event) => {
    event.preventDefault();
    if (!features.placeTokens || !resolvedMapState) return;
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
    setTokenContextMenu(null);
    if (!e.target.closest("button") && !e.target.closest(".konvajs-content")) {
      setSelectedInstanceId(null);
    }
  };

  return (
    <div onMouseDown={handleOutsideClick}>
      <MapEditingToolbar
        isLobbyMode={isLobbyMode}
        features={features}
        zoom={zoom}
        minZoom={MIN_MAP_ZOOM}
        maxZoom={MAX_MAP_ZOOM}
        zoomStep={MAP_ZOOM_STEP}
        panOffset={panOffset}
        changeZoom={changeZoom}
        setZoom={setZoom}
        setPanOffset={setPanOffset}
        saving={saving}
        resolvedMapState={resolvedMapState}
        handleSaveMapState={handleSaveMapState}
        canUseDeleteMode={canUseDeleteMode}
        isDeleteMode={isDeleteMode}
        setIsDeleteMode={setIsDeleteMode}
        setIsLockMode={setIsLockMode}
        setSelectedInstanceId={setSelectedInstanceId}
        isLockMode={isLockMode}
        selectedAsset={selectedAsset}
        canModifyItem={canModifyItem}
        handleChangeOrder={handleChangeOrder}
      />

      <div
        ref={canvasContainerRef}
        className={`${isLobbyMode ? "lobby-map-canvas" : "map-editor-canvas"}${isPanning ? " is-panning" : ""}`}
        title={`${features.zoom ? "Scroll to zoom" : ""}${features.zoom && features.pan ? "; " : ""}${features.pan ? "use the middle mouse button to pan" : ""}` || undefined}
        onDragOver={(event) => { if (features.placeTokens) event.preventDefault(); }}
        onDrop={handleDrop}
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
                canTransform={canTransformItem(item)}
                onSelect={() => handleAssetClick(item.instanceId)}
                onContextMenu={(event) => handleTokenContextMenu(event, item)}
                onUpdateAsset={handleUpdateAsset}
              />
            ))}
          </Layer>
        </Stage>
      </div>
      {tokenContextMenu && (() => {
        const contextAsset = placedAssets.find(
          (item) => item.instanceId === tokenContextMenu.instanceId,
        );
        if (!contextAsset) return null;
        const canDuplicate = canModifyItem(contextAsset) && !contextAsset.isLocked;
        const canDelete = canDeleteItem(contextAsset);
        const left = Math.max(8, Math.min(tokenContextMenu.x, window.innerWidth - 200));
        const top = Math.max(8, Math.min(tokenContextMenu.y, window.innerHeight - 100));
        return (
          <div
            className="map-token-context-menu"
            role="menu"
            aria-label={`${contextAsset.name || "Token"} actions`}
            style={{ left, top }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            {canDuplicate && (
              <button
                type="button"
                role="menuitem"
                onClick={() => handleDuplicateToken(contextAsset)}
              >
                Duplicate Token
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAssetPendingDelete(contextAsset);
                  setTokenContextMenu(null);
                }}
              >
                Remove from map
              </button>
            )}
          </div>
        );
      })()}
      {assetPendingDelete && (
        <MapDeleteConfirmation
          asset={assetPendingDelete}
          onCancel={() => setAssetPendingDelete(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}
