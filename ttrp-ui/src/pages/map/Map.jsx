import { useState } from "react";
import { useParams } from "react-router-dom";
import "./Map.css";
import MapList from "./components/MapList";
import CreateMap from "./components/CreateMap";
import MapEditing from "./components/MapEditing";
import AssetManagment from "./components/AssetManagment";
import ImportExportAssets from "./components/ImportExportAssets";
import LobbyMap from "./LobbyMap";
import { MAP_PAGE_FEATURES } from "./components/mapEditingFeatures";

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

  return (
    <div className="mapPage d-flex">
      <aside className="map-sidebar flex-column gap-3 flex-shrink-0">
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
      <main className="map-main">
        <MapEditing
          selectedMap={selectedMap}
          placedAssets={placedAssets}
          setPlacedAssets={setPlacedAssets}
          features={MAP_PAGE_FEATURES}
        />
      </main>
    </div>
  );
}