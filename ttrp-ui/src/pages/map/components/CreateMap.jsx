import { useState, useEffect } from "react";
import { MapService } from "../../../services/MapService";

export default function CreateMap({ onMapCreated }) {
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
      mapName: name,
      backgroundId: Number(selectedBackgroundId),
    };

    try {
      await MapService.createMap(payload);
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
      className="card map-create-controls"
      style={{
        padding: "16px",
        border: "1px solid #ccc",
        marginBottom: "16px",
        color: "#f5e6c8",
      }}
    >
      <div className="card-body">
        <h5 className="card-title">Create New Map</h5>

        <div className="mb-2">
          <label className="form-label">Map Name</label>
          <input
            type="text"
            value={mapName}
            onChange={(e) => setMapName(e.target.value)}
            placeholder="e.g. Goblin Cave"
            className="form-control"
          />
        </div>

        <div className="mb-3">
          <label className="form-label">Background</label>
          <select
            className="form-select"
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

        <button
          type="button"
          className="btn btn-primary"
          onClick={handleCreateClick}
        >
          Create Map
        </button>
      </div>
    </div>
  );
}