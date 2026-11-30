export function OrganizerModal() {
  return (
    <div className="modal fade" id="createOrganizerModal" tabIndex={-1} aria-labelledby="createOrganizerTitle">
      <div className={"modal-dialog"}>
        <div className={"modal-content"}>
          <div className={"modal-header"}>
            <h2 className="modal-title" id="createOrganizerTitle">Add Organizer</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className={"modal-body"}>
            <form id="createOrganizerForm" className="cabecs-form-stack">
              <label className="form-label">Organizer name *
                <input type={"text"} className={"form-control"} name={"name"} required />
              </label>
              <label className="form-label">Description
                <textarea className={"form-control"} name={"description"} rows={2} />
              </label>
            </form>
          </div>
          <div className={"modal-footer"}>
            <button type={"button"} className={"btn btn-secondary"} data-bs-dismiss={"modal"}>{"Cancel"}</button>
            <button type={"submit"} form={"createOrganizerForm"} className={"btn btn-primary"}>{"Save Organizer"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
