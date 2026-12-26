import { useState, useRef } from "react";
import { MapService } from "../../../services/MapService";

export default function ImportExportAssets() {
  const [bgFile, setBgFile] = useState(null);
  const [bgName, setBgName] = useState("");
  const [objFile, setObjFile] = useState(null);
  const [objName, setObjName] = useState("");

  const [loadingBg, setLoadingBg] = useState(false);
  const [loadingObj, setLoadingObj] = useState(false);

  const bgInputRef = useRef(null);
  const objInputRef = useRef(null);

  const handleUploadBg = async () => {
    if (!bgFile) {
      alert("Please select a background image file.");
      return;
    }
    const formData = new FormData();
    formData.append("file", bgFile);
    if (bgName) {
      formData.append("name", bgName);
    }
    try {
      setLoadingBg(true);
      await MapService.importBackground(formData);
      alert("Background uploaded successfully");
      setBgFile(null);
      setBgName("");
      if (bgInputRef.current) bgInputRef.current.value = "";
    } catch (err) {
      console.error("Failed to upload background:", err);
      alert("Error uploading background file.");
    } finally {
      setLoadingBg(false);
    }
  };

  const handleUploadObj = async () => {
    if (!objFile) {
      alert("Please select an object image file.");
      return;
    }
    const formData = new FormData();
    formData.append("file", objFile);
    if (objName) {
      formData.append("name", objName);
    }
    try {
      setLoadingObj(true);
      await MapService.importObject(formData);
      alert("Object uploaded successfully!");
      setObjFile(null);
      setObjName("");
      if (objInputRef.current) objInputRef.current.value = "";
    } catch (err) {
      console.error("Failed to upload object:", err);
      alert("Error uploading object file.");
    } finally {
      setLoadingObj(false);
    }
  };

  return (
    <div className="card map-import-controls">
      <div className="card-body">
        <h5 className="card-title">Import Maps &amp; Assets</h5>

        <div className="mb-3">
          <label className="form-label">Upload custom background</label>
          <input
            type="text"
            className="form-control mb-2"
            placeholder="Background name (optional)"
            value={bgName}
            onChange={(e) => setBgName(e.target.value)}
          />
          <input
            ref={bgInputRef}
            type="file"
            className="d-none"
            accept="image/*"
            onChange={(e) => setBgFile(e.target.files?.[0] || null)}
          />
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => bgInputRef.current?.click()}
            >
              Choose image
            </button>
            <span className="small text-muted">
              {bgFile ? bgFile.name : "No file chosen"}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleUploadBg}
            disabled={loadingBg}
          >
            {loadingBg ? "Uploading..." : "Upload Background"}
          </button>
        </div>

        <hr />

        <div>
          <label className="form-label">Upload custom object</label>
          <input
            type="text"
            className="form-control mb-2"
            placeholder="Object name (optional)"
            value={objName}
            onChange={(e) => setObjName(e.target.value)}
          />
          <input
            ref={objInputRef}
            type="file"
            className="d-none"
            accept="image/*"
            onChange={(e) => setObjFile(e.target.files?.[0] || null)}
          />
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => objInputRef.current?.click()}
            >
              Choose image
            </button>
            <span className="small text-muted">
              {objFile ? objFile.name : "No file chosen"}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleUploadObj}
            disabled={loadingObj}
          >
            {loadingObj ? "Uploading..." : "Upload Object"}
          </button>
        </div>
      </div>
    </div>
  );
}