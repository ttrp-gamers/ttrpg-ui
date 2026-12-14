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

  if (loading) return <p>Loading objects...</p>;
  if (error) return <p>{error}</p>;

  return (
    <div>
      <h2>Object Assets</h2>
      <ObjectPalette objects={objects} onSelect={onSelectAsset} />
    </div>
  );
}