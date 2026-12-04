import { resolveTokenImageUrl } from "../../services/TokenImageService";

export function pdfTokenImageSource(tokenUrl) {
  return tokenUrl
    ? resolveTokenImageUrl(tokenUrl)
    : new URL("/token-placeholder.png", window.location.origin).toString();
}

export function printable(value) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

export function imageFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the token image."));
      }
    };
    reader.onerror = () => reject(reader.error || new Error("Could not read the token image."));
    reader.readAsDataURL(file);
  });
}
