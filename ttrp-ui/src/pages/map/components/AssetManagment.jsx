// src/components/AssetManagment.jsx
import { useState, useEffect } from "react";
import { MapService } from "../../../services/MapService";
import ObjectPalette from "./ObjectPalette";

export default function AssetManagment({ onSelectAsset }) {
  const [objects, setObjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    MapService.getObjects()
      .then((data) => {
        setObjects(data || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error loading objects:", err);
        setError("Could not load assets.");
        setLoading(false);
      });
  }, []);

  return (
    <div className="card">
      <div className="card-body">
        <h5 className="card-title">Object Assets</h5>
        {loading && <p className="rpg-loading-text mb-0">Loading objects...</p>}
        {error && <div className="alert alert-danger mb-0">{error}</div>}
        {!loading && !error && (
          <ObjectPalette objects={objects} onSelect={onSelectAsset} />
        )}
      </div>
    </div>
  );
}