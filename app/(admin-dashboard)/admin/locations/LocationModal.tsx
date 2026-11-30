export function LocationModal() {
  return (
    <div className="modal fade" id="createLocationModal" tabIndex={-1} aria-labelledby="locationModalTitle">
      <div className={"modal-dialog modal-lg modal-dialog-scrollable"}>
        <div className={"modal-content"}>
          <div className={"modal-header"}>
            <h2 className="modal-title" id="locationModalTitle">Add Location</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className={"modal-body"}>
            <form id="createLocationForm" className="cabecs-form-stack">
              <input type={"hidden"} name={"id"} />
              <div className="cabecs-form-grid">
                <label className="form-label cabecs-form-wide">Location name *
                  <input className="form-control" name="name" required maxLength={200} />
                </label>
                <label className="form-label cabecs-form-wide">Description
                  <textarea className="form-control" name="description" rows={2} />
                </label>
              </div>
              <fieldset className="cabecs-form-section">
                <legend>GPS and radius</legend>
                <div className="cabecs-form-stack">
                  <p className="form-text m-0" id="locationMapHelp">Click or tap the map to place a pin. Use + and − or pinch to zoom.</p>
                  <div id={"locationMap"} role={"region"} aria-label={"Choose a point on the map"} aria-describedby={"locationMapHelp"} />
                  <div id={"locationMapStatus"} className="form-text m-0" role="status" />
                  <div className="cabecs-form-map-actions">
                    <button type={"button"} className={"btn btn-outline-primary btn-sm"} id={"useLocationGps"}>
                      <i className={"fas fa-location-crosshairs"} />
                      {" Use my location "}
                    </button>
                    <button type={"button"} className={"btn btn-outline-secondary btn-sm"} id={"useLocationMapCenter"}>{"Set pin at map center"}</button>
                  </div>
                  <div id="locationGpsStatus" className="form-text m-0" role="status" />
                  <div className="cabecs-form-grid">
                    <label className="form-label">
                      {"Latitude "}
                      <input className={"form-control"} type={"number"} name={"latitude"} min={"-90"} max={"90"} step={"any"} />
                    </label>
                    <label className="form-label">
                      {"Longitude "}
                      <input className={"form-control"} type={"number"} name={"longitude"} min={"-180"} max={"180"} step={"any"} />
                    </label>
                    <label className="form-label">
                      Radius (meters)
                      <input className="form-control" type="number" name="radius_meters" min="1" max="2147483647" step="1" placeholder="e.g. 100" />
                    </label>
                  </div>
                </div>
              </fieldset>
            </form>
          </div>
          <div className={"modal-footer"}>
            <button type={"button"} className={"btn btn-secondary"} data-bs-dismiss={"modal"}>{"Cancel"}</button>
            <button type={"submit"} form={"createLocationForm"} className={"btn btn-primary"}>{"Save Location"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
