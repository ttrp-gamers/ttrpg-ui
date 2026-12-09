import React, { useState, useEffect } from "react";
import { MapService } from "../../../services/MapService";

export default function MapList({ refreshKey, selectedMap, onSelectMap, onMapDeleted }) {
  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchMaps = async () => {
    try {
      setLoading(true);
      const data = await MapService.getMaps();
      setMaps(data || []);
    } catch (err) {
      console.log("Failed to fetch maps:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaps();
  },[refreshKey]);


  const handleDelete = async (e, map) => {
    e.stopPropagation();
    try {
      await MapService.deleteMap(map.id);
      onMapDeleted?.(map);
      await fetchMaps();
    } catch (err) {
      console.error("Failed to delete map:", err);
      alert("Failed to delete map.");
    }
  };

  return (
    <div
      className="map-list-container"
      style={{ padding: "16px", zIndex: 10, position: "relative", color: "#f5e6c8",}}
    >
      <h1>Your maps</h1>
      <button onClick={fetchMaps} className="btn btn-primary">
        Refresh List
      </button>
      {loading && <p>Loading maps...</p>}

      {!loading && maps.length === 0 && <p>No maps created yet.</p>}

      {!loading && maps.length > 0 && (
        <ul>
          {maps.map((map) => (
            <li
              key={map.id}
              style={{ cursor: "pointer", margin: "6px 0", display: "flex", alignItems: "center", gap: 12, fontWeight: selectedMap?.name === map.name ? "bold" : "normal",
                textDecoration: selectedMap?.name === map.name ? "underline" : "none", }}
              onClick={() => onSelectMap && onSelectMap(map)}
            >
              <span>{map.name}</span>
              <button
                  className="btn btn-sm btn-danger"
                  onClick={(e) => handleDelete(e, map)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
