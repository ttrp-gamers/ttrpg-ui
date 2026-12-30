import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import SavedCharacters from "../character/components/SavedCharacters";
import SavedMonsters from "../character/components/SavedMonsters";
import { LiveConnectionService } from "../../services/LiveConnectionService";
import { MapService } from "../../services/MapService";
import { Socket } from "../../services/Socket";
import MapEditing from "./components/MapEditing";
import { LOBBY_MAP_FEATURES } from "./components/mapEditingFeatures";

export default function LobbyMap({ lobbyId }) {
  const { user } = useAuth();
  const [maps, setMaps] = useState([]);
  const [mapState, setMapState] = useState(null);
  const [isHost, setIsHost] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [placedAssets, setPlacedAssets] = useState([]);
  const pendingSave = useRef(null);

  const loadLobby = useCallback(async () => {
    try {
      const [connections, sharedState] = await Promise.all([
        LiveConnectionService.list(),
        LiveConnectionService.getMapState(lobbyId),
      ]);
      const currentConnection = connections.find((connection) => connection.id === lobbyId);
      setIsHost(currentConnection?.role === "GAME_MASTER");
      setMapState(sharedState);
      setError(null);
      if (currentConnection?.role === "GAME_MASTER") {
        setMaps(await MapService.getMaps());
      }
    } catch (loadError) {
      console.error("Failed to load the lobby map:", loadError);
      setError(loadError.response?.data?.message || "Could not load the lobby map.");
    } finally {
      setLoading(false);
    }
  }, [lobbyId]);

  useEffect(() => {
    Socket.watch(lobbyId);
    const unsubscribe = Socket.onLobbyEvent(lobbyId, (event) => {
      if (event?.type === "MAP_STATE") setMapState(event.payload);
      if (event?.type === "ENDED") setMapState(null);
    });
    void Promise.resolve().then(loadLobby);
    return () => {
      unsubscribe();
      Socket.unwatch(lobbyId);
    };
  }, [lobbyId, loadLobby]);

  const handleSelectMap = async (event) => {
    const mapId = Number(event.target.value);
    if (!mapId) return;
    window.clearTimeout(pendingSave.current);
    setError(null);
    try {
      setMapState(await LiveConnectionService.selectMap(lobbyId, mapId));
    } catch (selectError) {
      console.error("Failed to select the lobby map:", selectError);
      setError(selectError.response?.data?.message || "Could not select this map.");
    }
  };

  const handleSaveState = useCallback(async (assets) => {
    if (!mapState) return;
    window.clearTimeout(pendingSave.current);
    setError(null);
    const request = {
      ...mapState,
      objects: assets.map((item, index) => ({
        instanceId: String(item.instanceId),
        assetId: item.assetId ?? null,
        name: item.name,
        assetPath: item.assetPath ?? null,
        tokenType: item.tokenType ?? null,
        tokenId: item.tokenId ?? null,
        ownerUserId: item.ownerUserId ?? null,
        tokenUrl: item.tokenUrl ?? null,
        gridX: item.gridX,
        gridY: item.gridY,
        widthInCells: item.widthInCells || 1,
        heightInCells: item.heightInCells || 1,
        rotation: item.rotation || 0,
        zIndex: item.zIndex ?? index,
      })),
    };
    try {
      setMapState(await LiveConnectionService.saveMapState(lobbyId, request));
    } catch (saveError) {
      console.error("Failed to save lobby map changes:", saveError);
      setError(saveError.response?.data?.message || "Could not save lobby map changes.");
    }
  }, [lobbyId, mapState]);

  const scheduleSaveState = useCallback((assets) => {
    window.clearTimeout(pendingSave.current);
    pendingSave.current = window.setTimeout(() => handleSaveState(assets), 300);
  }, [handleSaveState]);

  useEffect(() => () => window.clearTimeout(pendingSave.current), []);

  const selectedMap = mapState ? { id: mapState.mapId, name: mapState.name } : null;

  return (
    <div className="lobby-map-view">
      <aside
        id="lobby-map-assets"
        className={`lobby-map-sidebar${isSidebarCollapsed ? " is-collapsed" : ""}`}
        aria-hidden={isSidebarCollapsed}
        inert={isSidebarCollapsed}
      >
        <header className="lobby-map-sidebar-header">
          <h2 className="h5">Lobby Map</h2>
          <button
            className="lobby-map-sidebar-collapse"
            type="button"
            onClick={() => setIsSidebarCollapsed(true)}
            aria-controls="lobby-map-assets"
            aria-expanded={!isSidebarCollapsed}
            aria-label="Collapse map assets panel"
          >
            Hide
          </button>
        </header>
        {isHost && (
          <div className="mb-3">
            <label className="form-label" htmlFor="lobby-map-select">Choose a map</label>
            <select
              id="lobby-map-select"
              className="form-select"
              value={mapState?.mapId || ""}
              onChange={handleSelectMap}
              disabled={loading || maps.length === 0}
            >
              <option value="">Select a saved map</option>
              {maps.map((map) => <option key={map.id} value={map.id}>{map.name}</option>)}
            </select>
            {maps.length === 0 && !loading && <small className="text-muted">Create a map from the Maps page first.</small>}
          </div>
        )}
        {loading && <p role="status">Loading lobby map...</p>}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {!mapState && !loading && <p className="text-muted">The game master has not selected a map yet.</p>}
        <SavedCharacters draggable />
        {isHost && <div className="mt-3"><SavedMonsters draggable /></div>}
      </aside>
      {isSidebarCollapsed && (
        <button
          className="lobby-map-sidebar-toggle"
          type="button"
          onClick={() => setIsSidebarCollapsed(false)}
          aria-controls="lobby-map-assets"
          aria-expanded={false}
        >
          Show map assets
        </button>
      )}
      {mapState && (
        <MapEditing
          selectedMap={selectedMap}
          placedAssets={placedAssets}
          setPlacedAssets={setPlacedAssets}
          sharedMapState={mapState}
          onSaveState={handleSaveState}
          onStateChange={scheduleSaveState}
          canEditAll={isHost}
          currentUserId={user?.id}
          isLobbyMode
          features={LOBBY_MAP_FEATURES}
        />
      )}
    </div>
  );
}
