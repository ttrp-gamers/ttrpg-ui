import { useState } from "react";
import "./Map.css";
import MapList from "./components/MapList";
import CreateMap from "./components/CreateMap";
import MapEditing from "./components/MapEditing";
import AssetManagment from "./components/AssetManagment";
import ImportExportAssets from "./components/ImportExportAssets";

export default function Map() {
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
    };
    setPlacedAssets((prev) => [...prev, newPlacedAsset]);
  };

  return (
    <div className="mapPage">
      <div className="map-top-bar justify-content-center">
        <ImportExportAssets />
        <MapList
          refreshKey={refreshKey}
          selectedMap={selectedMap}
          onSelectMap={handleSelectMap}
          onMapDeleted={handleMapDeleted}
        />
        <CreateMap onMapCreated={handleMapCreated} />
        <AssetManagment onSelectAsset={handleAddAssetToMap} />
      </div>
      <MapEditing
        selectedMap={selectedMap}
        placedAssets={placedAssets}
        setPlacedAssets={setPlacedAssets}
      />
    </div>
  );
}
