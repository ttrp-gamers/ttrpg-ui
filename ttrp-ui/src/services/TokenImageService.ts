import { api } from "./Api";

export const uploadTokenImage = async (file: File): Promise<string> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await api.post<{ tokenUrl: string }>("/v1/token-images", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data.tokenUrl;
};

export const resolveTokenImageUrl = (tokenUrl: string): string =>
  new URL(tokenUrl, api.defaults.baseURL ?? window.location.origin).toString();
