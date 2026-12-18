import { useCallback, useState } from "react";
import { MapService } from "../../../services/MapService";

export function useMapState() {
  const [mapState, setMapState] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchMapState = useCallback(async (mapName) => {
    const trimmedName = mapName.trim();
    if (!trimmedName) {
      alert("Please enter a map name to load.");
      return;
    }

    try {
      setLoading(true);
      const data = await MapService.getMapState(trimmedName);
      setMapState(data || null);
    } catch (err) {
      console.error("Failed to fetch map state:", err);
      const status = err.response?.status;
      if (status === 404) alert("Map not found.");
      else if (status === 401 || status === 403) alert("Your login expired. Please log in again.");
      else alert(`Could not load the map (error ${status ?? "network"}).`);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearMapState = useCallback(() => setMapState(null), []);

  return { mapState, loading, fetchMapState, clearMapState };
}