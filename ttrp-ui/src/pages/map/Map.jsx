import { useState } from "react";
import { useParams } from "react-router-dom";
import "./Map.css";
import { MapService } from "../../services/MapService";
import MapList from "./components/MapList";
import CreateMap from "./components/CreateMap";
import MapEditing from "./components/MapEditing";
import AssetManagment from "./components/AssetManagment";
import ImportExportAssets from "./components/ImportExportAssets";
import LobbyMap from "./LobbyMap";

export default function Map() {
  const { lobbyId: rawLobbyId } = useParams();
  const lobbyId = Number(rawLobbyId);
  if (Number.isInteger(lobbyId) && lobbyId > 0) {
    return <LobbyMap lobbyId={lobbyId} />;
  }
  return <MapWorkspace />;
}

function MapWorkspace() {
  // From feature/map-categories-delete: map list refresh & active map selection
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedMap, setSelectedMap] = useState(null);

  // From main: placed assets on the active map canvas
  const [placedAssets, setPlacedAssets] = useState([]);
  const [saving, setSaving] = useState(false);

  const handleMapCreated = () => {
    setRefreshKey((k) => k + 1);
  };

  const handleSelectMap = (map) => {
    setSelectedMap(map);
  };

  const handleMapDeleted = (map) => {
    if (selectedMap?.name === map.name) {
      setSelectedMap(null);
      setPlacedAssets([]); // Clear canvas if the active map was deleted
    }
  };

  const handleAddAssetToMap = (asset) => {
    const newPlacedAsset = {
      instanceId: Date.now(),
      assetId: asset.id,
      name: asset.name,
      assetPath: asset.backgroundPath || asset.assetPath,
      gridX: 0,
      gridY: 0,
      widthInCells: 4,
      heightInCells: 4,
      rotation: 0,
      isLocked: false,
    };
    setPlacedAssets((prev) => [...prev, newPlacedAsset]);
  };

  const handleSaveMapState = async () => {
    if (!selectedMap?.id) return;

    const payload = {
      mapId: selectedMap.id,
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

  return (
    <div className="mapPage d-flex">
      <aside className="map-sidebar flex-column gap-3 flex-shrink-0">
        <button
          className="btn btn-primary w-100"
          onClick={handleSaveMapState}
          disabled={saving || !selectedMap}
        >
          {saving ? "Saving..." : "Save State"}
        </button>
        <MapList
          refreshKey={refreshKey}
          selectedMap={selectedMap}
          onSelectMap={handleSelectMap}
          onMapDeleted={handleMapDeleted}
        />
        <AssetManagment onSelectAsset={handleAddAssetToMap} />
        <CreateMap onMapCreated={handleMapCreated} />

        <ImportExportAssets />
      </aside>
      <main className="flex-grow-1 overflow-auto p-3">
        <MapEditing
          selectedMap={selectedMap}
          placedAssets={placedAssets}
          setPlacedAssets={setPlacedAssets}
        />
      </main>
    </div>
  );
}