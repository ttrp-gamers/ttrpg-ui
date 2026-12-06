import { useEffect, useRef, useState } from "react";
import { resolveTokenImageUrl } from "../../../services/TokenImageService";
import "./TokenImage.css";

// 5 MB max size
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg"];
const TOKEN_PLACEHOLDER = "/token-placeholder.png";

function useTokenPreview(file, imageUrl) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) return undefined;
    let active = true;
    const reader = new FileReader();
    reader.onload = () => {
      if (active && typeof reader.result === "string") {
        setPreview({ file, url: reader.result });
      }
    };
    reader.readAsDataURL(file);
    return () => {
      active = false;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  const previewUrl = preview?.file === file ? preview.url : null;
  return file
    ? previewUrl || TOKEN_PLACEHOLDER
    : imageUrl
      ? resolveTokenImageUrl(imageUrl)
      : TOKEN_PLACEHOLDER;
}

export function TokenAvatar({ imageUrl, name, className = "" }) {
  const src = useTokenPreview(null, imageUrl);
  return (
    <img
      className={`token-avatar ${className}`}
      src={src}
      alt={`${name} token`}
      onError={(event) => {
        if (event.currentTarget.getAttribute("src") !== TOKEN_PLACEHOLDER) {
          event.currentTarget.src = TOKEN_PLACEHOLDER;
        }
      }}
    />
  );
}

export default function TokenImageField({ imageUrl, file, onFileChange, onClear }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const src = useTokenPreview(file, imageUrl);

  const chooseFile = (selectedFile) => {
    if (!selectedFile) return;
    if (!ACCEPTED_TYPES.includes(selectedFile.type)) {
      setError("Choose a PNG or JPEG image.");
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("Token images must be 5 MB or smaller.");
      return;
    }
    setError("");
    onFileChange(selectedFile);
  };

  return (
    <div
      className={`token-image-dropzone ${isDragging ? "is-dragging" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        chooseFile(event.dataTransfer.files?.[0]);
      }}
    >
      <img
        className="token-avatar token-avatar-preview"
        src={src}
        alt="Token image preview"
        onError={(event) => {
          if (event.currentTarget.getAttribute("src") !== TOKEN_PLACEHOLDER) {
            event.currentTarget.src = TOKEN_PLACEHOLDER;
          }
        }}
      />
      <div className="token-image-controls">
        <strong>Token image</strong>
        <span className="small text-muted">Drop a PNG or JPEG here, or choose a file (max 5 MB).</span>
        <div className="d-flex flex-wrap gap-2 mt-2">
          <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => inputRef.current?.click()}>
            Choose image
          </button>
          {(file || imageUrl) && (
            <button className="btn btn-sm btn-outline-secondary" type="button" onClick={onClear}>
              Remove image
            </button>
          )}
        </div>
        {file && <span className="small text-muted mt-1">{file.name}</span>}
        {error && <span className="small text-danger mt-1" role="alert">{error}</span>}
      </div>
      <input
        ref={inputRef}
        className="d-none"
        type="file"
        accept="image/png,image/jpeg"
        onChange={(event) => {
          chooseFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <div className="token-image-drag-hint" aria-hidden="true">Drop image to upload</div>
    </div>
  );
}
