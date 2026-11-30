export function UserModal() {
  return (
    <div className="modal fade" id="createUserModal" tabIndex={-1} aria-labelledby="createUserTitle">
      <div className="modal-dialog modal-lg">
        <div className={"modal-content"}>
          <div className={"modal-header"}>
            <h2 className="modal-title" id="createUserTitle">Add User</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className={"modal-body"}>
            <form id="createUserForm" className="cabecs-form-grid">
              <label className="form-label cabecs-form-wide">Full name *
                <input type={"text"} className={"form-control"} name={"name"} required />
              </label>
              <label className="form-label">Student ID *
                <input type={"text"} className={"form-control"} name={"student_id"} required />
              </label>
              <label className="form-label">Email *
                <input type="email" className="form-control" name="email" autoComplete="off" required />
              </label>
              <label className="form-label">Password *
                <input type="password" className="form-control" name="password" autoComplete="new-password" required />
              </label>
              <label className="form-label">Role
                <select className={"form-select"} name={"role"}>
                  <option value={"student"}>{"Student"}</option>
                  <option value={"admin"}>{"Administrator"}</option>
                </select>
              </label>
            </form>
          </div>
          <div className={"modal-footer"}>
            <button type={"button"} className={"btn btn-secondary"} data-bs-dismiss={"modal"}>{"Cancel"}</button>
            <button type={"submit"} form={"createUserForm"} className={"btn btn-primary"}>{"Add User"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
