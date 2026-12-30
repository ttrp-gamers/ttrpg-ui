export default function MapDeleteConfirmation({ asset, onCancel, onConfirm }) {
  return (
    <div
      className="map-delete-confirm-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <section
        className="map-delete-confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="map-delete-confirm-title"
        aria-describedby="map-delete-confirm-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onCancel();
          } else if (event.key === "Tab") {
            const buttons = event.currentTarget.querySelectorAll("button:not(:disabled)");
            const firstButton = buttons[0];
            const lastButton = buttons[buttons.length - 1];
            if (event.shiftKey && document.activeElement === firstButton) {
              event.preventDefault();
              lastButton.focus();
            } else if (!event.shiftKey && document.activeElement === lastButton) {
              event.preventDefault();
              firstButton.focus();
            }
          }
        }}
      >
        <h2 id="map-delete-confirm-title">Remove from map?</h2>
        <p id="map-delete-confirm-description">
          <strong>{asset.name || "This item"}</strong> will be removed from this map.
        </p>
        <div className="map-delete-confirm-actions">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={onCancel}
            autoFocus
          >
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>
            Remove from map
          </button>
        </div>
      </section>
    </div>
  );
}
