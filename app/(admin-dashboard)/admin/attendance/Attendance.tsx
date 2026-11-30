export function Attendance() {
  return (
    <div id={"attendance"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>Attendance Records</h1>
        <button className={"btn btn-outline-secondary cabecs-export"} type={"button"} id={"exportAttendance"}>
          <i className={"fas fa-download"} aria-hidden={"true"} />
          {" Export CSV "}
        </button>
      </header>
      <div className={"cabecs-filters"}>
        <div className={"cabecs-filter-row"}>
          <label className={"cabecs-filter-field"}>
            <span>{"Event"}</span>
            <select className={"form-select"} id={"eventFilter"}>
              <option value={""}>{"All Events"}</option>
            </select>
          </label>
          <label className={"cabecs-filter-field"}>
            <span>{"Status"}</span>
            <select className={"form-select"} id={"attendanceStatusFilter"}>
              <option value={""}>{"All Statuses"}</option>
              <option value={"present"}>{"Present"}</option>
              <option value={"late"}>{"Late"}</option>
              <option value={"absent"}>{"Absent"}</option>
            </select>
          </label>
          <div className={"cabecs-filter-actions"}>
            <button className={"btn btn-sm btn-outline-secondary"} type={"button"} data-admin-action={"clearAttendanceFilters"}>{"Clear filters"}</button>
          </div>
        </div>
        <details className={"cabecs-more-filters"}>
          <summary>
            {"More filters "}
            <span className={"cabecs-active-filters"} hidden />
          </summary>
          <div className={"cabecs-filter-row cabecs-filter-extra"}>
            <label className={"cabecs-filter-field"}>
              <span>{"Student"}</span>
              <select className={"form-select"} id={"attendanceSearchInput"}>
                <option value={""}>{"All students"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Check-in date from"}</span>
              <select className={"form-select"} id={"attendanceFromDate"} aria-label={"Check-in date from"}>
                <option value={""}>{"Any date"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Check-in date to"}</span>
              <select className={"form-select"} id={"attendanceToDate"} aria-label={"Check-in date to"}>
                <option value={""}>{"Any date"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Sort by"}</span>
              <select className={"form-select"} id={"attendanceSortBy"}>
                <option value={"latest"}>{"Check-in time — Newest first"}</option>
                <option value={"oldest"}>{"Check-in time — Oldest first"}</option>
                <option value={"name_asc"}>{"Student name — A to Z"}</option>
                <option value={"name_desc"}>{"Student name — Z to A"}</option>
                <option value={"event_asc"}>{"Event — A to Z"}</option>
                <option value={"event_desc"}>{"Event — Z to A"}</option>
                <option value={"status"}>{"Status — Present, Late, Absent"}</option>
              </select>
            </label>
          </div>
        </details>
      </div>
      <div className="table-responsive cabecs-table-panel">
        <table className={"table table-bordered"} id={"attendanceTable"}>
          <thead>
            <tr>
              <th>{"Student"}</th>
              <th>{"Event"}</th>
              <th>{"Check In"}</th>
              <th>{"Check Out"}</th>
              <th>{"Status"}</th>
              <th>{"Actions"}</th>
            </tr>
          </thead>
          <tbody id={"attendanceTableBody"}>
            <tr>
              <td colSpan={6} className={"text-center text-muted"}>
                <i className={"fas fa-spinner fa-spin"} />
                {" Loading attendance... "}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
