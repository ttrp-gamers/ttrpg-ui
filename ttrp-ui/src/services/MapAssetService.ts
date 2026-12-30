import { BACKEND_BASE_URL } from "./Api";

export const resolveMapAssetUrl = (assetPath: string): string =>
  new URL(assetPath, `${BACKEND_BASE_URL}/`).toString();
