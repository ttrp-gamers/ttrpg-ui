import { useState } from "react"; // NEW
import "./Map.css";
import MapList from "./components/MapList";
import CreateMap from "./components/CreateMap";
import MapEditing from "./components/MapEditing";

export default function Map() {
    // NEW: changing this number tells MapList to reload
    const [refreshKey, setRefreshKey] = useState(0);
    // NEW: the map the user clicked in the list
    const [selectedMap, setSelectedMap] = useState(null);

    const handleMapCreated = () => {
        setRefreshKey((k) => k + 1);
    };

    const handleSelectMap = (map) => {
        setSelectedMap(map);
    };

    const handleMapDeleted = (map) => {
        if (selectedMap?.name === map.name) setSelectedMap(null);
    };

    return (
        <div style={{ position: "relative", width: "100vw", height: "100vh" }}>
            {/* Get all maps */}
            <MapList refreshKey={refreshKey} selectedMap={selectedMap} onSelectMap={handleSelectMap}  onMapDeleted={handleMapDeleted}/> {/* NEW props */}
            {/* Create new map */}
            <CreateMap onMapCreated={handleMapCreated}
            />
            {/* Map Editing */}
            <MapEditing selectedMap={selectedMap} /> {/* NEW prop */}
        </div>
    );
}