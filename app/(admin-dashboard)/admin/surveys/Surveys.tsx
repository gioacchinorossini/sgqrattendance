export function Surveys() {
  return (
    <div id={"surveys"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>Surveys</h1>
        <button className={"btn btn-primary"} id={"openCreateSurveyModalBtn"} data-bs-toggle={"modal"} data-bs-target={"#createSurveyModal"}>
          <i className={"fas fa-plus"} />
          {" Create Survey "}
        </button>
      </header>
      <div className="cabecs-filters cabecs-filter-row">
        <label className="cabecs-filter-field">
          <span>Event</span>
          <select className="form-select" id="surveysEventSelect" />
        </label>
        <button type="button" className="btn btn-outline-secondary btn-sm" id="refreshSurveysBtn">
          <i className="fas fa-sync" aria-hidden="true" /> Refresh
        </button>
      </div>
      <div className="table-responsive cabecs-table-panel">
        <table className={"table table-bordered"}>
          <thead>
            <tr>
              <th>{"Title"}</th>
              <th>{"Description"}</th>
              <th>{"Status"}</th>
              <th>{"Created"}</th>
              <th>{"Actions"}</th>
            </tr>
          </thead>
          <tbody id={"surveysTableBody"}>
            <tr>
              <td colSpan={5} className={"text-center text-muted"}>
                <i className={"fas fa-spinner fa-spin"} />
                {" Loading surveys..."}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
