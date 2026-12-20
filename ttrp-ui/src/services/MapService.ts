import { api } from "./Api";

export const MapService = {
  getMaps: async () => {
    const response = await api.get("/v1/map");
    return response.data;
  },

  getBackgrounds: async () => {
    const response = await api.get("/v1/map/backgrounds");
    return response.data;
  },

  getObjects: async () => {
    const response = await api.get("/v1/map/objects");
    return response.data;
  },

  deleteMap: async (mapId) => {
    await api.delete(`/v1/map/${mapId}`);
  },

  exportMapPdf: async (mapId) => {
    const response = await api.get(`/v1/map/${mapId}/pdf`, { responseType: "blob" });
    return response.data;
  },

  createMap: async (mapRequest) => {
    const response = await api.post("/v1/map", mapRequest);
    return response.data;
  },

  getMapState: async (mapName) => {
    const encodedName = encodeURIComponent(mapName);
    const response = await api.get(`/v1/map/state/${encodedName}`);
    return response.data;
  },
  saveMapState: async (mapObjectRequest) => {
      const response = await api.post("/v1/map/state", mapObjectRequest);
      return response.data;
    },
    importBackground: async (formData) => {
    const response = await api.post("/v1/map/import/bg", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  importObject: async (formData) => {
    const response = await api.post("/v1/map/import/obj", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },
};
