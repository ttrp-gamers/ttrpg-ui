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
  }, [refreshKey]);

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

  const handleExportPdf = async (e, map) => {
    e.stopPropagation();
    try {
      const blob = await MapService.exportMapPdf(map.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${map.name}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error("Failed to export map:", err);
      alert("Failed to export the map as PDF.");
    }
  };

  return (
      <div className="card">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center gap-3 mb-2">
            <h5 className="card-title mb-0">Your Maps</h5>
            <button onClick={fetchMaps} className="btn btn-primary btn-sm">
              Refresh
            </button>
          </div>

          {loading && <p className="rpg-loading-text mb-0">Loading maps...</p>}

          {!loading && maps.length === 0 && (
              <p className="text-muted mb-0">No maps created yet.</p>
          )}

          {!loading && maps.length > 0 && (
              <ul className="list-unstyled mb-0">
                {maps.map((map) => (
                    <li
                        key={map.id}
                        className="d-flex justify-content-between align-items-center gap-3 py-1"
                        style={{
                          cursor: "pointer",
                          fontWeight: selectedMap?.name === map.name ? "bold" : "normal",
                          textDecoration: selectedMap?.name === map.name ? "underline" : "none",
                        }}
                        onClick={() => onSelectMap && onSelectMap(map)}
                    >
                      <span>{map.name}</span>
                      {/* CHANGED: PDF and Delete buttons side by side */}
                      <span className="d-flex gap-2">
                  <button
                      className="btn btn-sm btn-outline-secondary"
                      onClick={(e) => handleExportPdf(e, map)}
                  >
                    PDF
                  </button>
                  <button
                      className="btn btn-sm btn-outline-danger"
                      onClick={(e) => handleDelete(e, map)}
                  >
                    Delete
                  </button>
                </span>
                    </li>
                ))}
              </ul>
          )}
        </div>
      </div>
  );
}