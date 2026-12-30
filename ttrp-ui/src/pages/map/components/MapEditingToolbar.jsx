export default function MapEditingToolbar({
  isLobbyMode,
  zoom,
  minZoom,
  maxZoom,
  zoomStep,
  panOffset,
  changeZoom,
  setZoom,
  setPanOffset,
  saving,
  resolvedMapState,
  handleSaveMapState,
  canUseDeleteMode,
  isDeleteMode,
  setIsDeleteMode,
  setIsLockMode,
  setSelectedInstanceId,
  isLockMode,
  selectedAsset,
  canModifyItem,
  handleChangeOrder,
}) {
  return (
    <div
      className={isLobbyMode ? "lobby-map-controls" : undefined}
      style={isLobbyMode ? undefined : { top: 10, right: 10, zIndex: 10, position: "relative" }}
    >
      {isLobbyMode && (
        <div className="lobby-map-zoom-controls" role="group" aria-label="Map zoom controls">
          <button type="button" onClick={() => changeZoom(-zoomStep)} disabled={zoom <= minZoom} aria-label="Zoom out">
            −
          </button>
          <span aria-live="polite">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => changeZoom(zoomStep)} disabled={zoom >= maxZoom} aria-label="Zoom in">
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
  );
}
