import { useState, useEffect } from "react";
import { MapService } from "../../../services/MapService";

export function objectManagment() {
  const [objects, setObjects] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchObjects = async () => {
    try {
      setLoading(true);
      const data = await MapService.getObjects();
      setObjects(data || null);
    } catch (err) {
      console.error("Failed to fetch map state:", err);
      alert("Could not load objects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchObjects();
  }, []);

  return { objects, loading, fetchObjects }; // NEW: fetchObjects is returned too
}
