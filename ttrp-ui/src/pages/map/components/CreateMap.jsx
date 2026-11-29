import { useState, useEffect } from "react";
import { MapService } from "../../../services/MapService";

export default function CreateMap({ onMapCreated }){
  const [mapName, setMapName] = useState("");
  const [backgrounds, setBackgrounds] = useState([]);
  const [selectedBackgroundId, setSelectedBackgroundId] = useState("");
  useEffect(() => {
    MapService.getBackgrounds().then((data) => {
      const bgList = data || [];
      setBackgrounds(bgList);
      if (bgList.length > 0) {
        setSelectedBackgroundId(bgList[0].id);
      }
    });
  }, []);

  const handleCreateClick = async () => {
    if (!mapName.trim() || !selectedBackgroundId) {
      alert("Please enter a map name and select a background.");
      return;
    }

    const name = mapName.trim();

    const payload = {
      mapName: mapName.trim(),
      backgroundId: Number(selectedBackgroundId),
    };

    try {
      await MapService.createMap(payload); // NEW: no variable, the backend returns 204 (empty)
      onMapCreated?.(name);
      setMapName("");
    } catch (err) {
      console.error("Failed to create map:", err);
      if (err.response?.status === 409) {
        alert("You already have a map with this name. Please choose another one.");
      } else {
        alert("Failed to create map.");
      }
    }
  };

  return (
    <div
      style={{
        padding: "16px",
        border: "1px solid #ccc",
        marginBottom: "16px",
        color: "#f5e6c8",
      }}
    >
      <h3>Create New Map</h3>

      <div style={{ marginBottom: "10px" }}>
        <label>Map Name: </label>
        <input
          type="text"
          value={mapName}
          onChange={(e) => setMapName(e.target.value)}
          placeholder="e.g. Goblin Cave"
          style={{ background: "#fff", color: "#000" }}
        />
      </div>

      <div style={{ marginBottom: "10px" }}>
        <label>Background: </label>
        <select
          value={selectedBackgroundId}
          onChange={(e) => setSelectedBackgroundId(e.target.value)}
        >
          {backgrounds.map((bg) => (
            <option key={bg.id} value={bg.id}>
              {bg.name}
            </option>
          ))}
        </select>
      </div>

      {/* Action Button */}
      <button onClick={handleCreateClick}>Create Map</button>
    </div>
  );
}
