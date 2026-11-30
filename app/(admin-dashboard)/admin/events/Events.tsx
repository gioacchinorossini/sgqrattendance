export function Events() {
  return (
    <div id={"events"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>Events</h1>
        <button className={"btn btn-primary"} data-bs-toggle={"modal"} data-bs-target={"#createEventModal"}>
          <i className={"fas fa-plus"} />
          {" Create Event "}
        </button>
      </header>
      <div className={"cabecs-filters"}>
        <div className={"cabecs-filter-row"}>
          <label className={"cabecs-filter-field"}>
            <span>{"Status"}</span>
            <select className={"form-select"} id={"eventsStatusFilter"}>
              <option value={""}>{"All Statuses"}</option>
              <option value={"upcoming"}>{"Upcoming"}</option>
              <option value={"ongoing"}>{"Ongoing"}</option>
              <option value={"completed"}>{"Completed"}</option>
            </select>
          </label>
          <div className={"cabecs-filter-actions"}>
            <button className={"btn btn-sm btn-outline-secondary"} type={"button"} data-admin-action={"clearEventFilters"}>{"Clear filters"}</button>
          </div>
        </div>
        <details className={"cabecs-more-filters"}>
          <summary>
            {"More filters "}
            <span className={"cabecs-active-filters"} hidden />
          </summary>
          <div className={"cabecs-filter-row cabecs-filter-extra"}>
            <label className={"cabecs-filter-field"}>
              <span>{"Location"}</span>
              <select className={"form-select"} id={"eventsLocationFilter"}>
                <option value={""}>{"All Locations"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Organizer"}</span>
              <select className={"form-select"} id={"eventsOrganizerFilter"}>
                <option value={""}>{"All Organizers"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Start date from"}</span>
              <select className={"form-select"} id={"eventsFromDate"} aria-label={"Event start date from"}>
                <option value={""}>{"Any date"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Start date to"}</span>
              <select className={"form-select"} id={"eventsToDate"} aria-label={"Event start date to"}>
                <option value={""}>{"Any date"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Sort by"}</span>
              <select className={"form-select"} id={"eventsSortBy"}>
                <option value={"latest"}>{"Start time — Newest first"}</option>
                <option value={"oldest"}>{"Start time — Oldest first"}</option>
                <option value={"created_newest"}>{"Created — Newest first"}</option>
                <option value={"created_oldest"}>{"Created — Oldest first"}</option>
                <option value={"title_asc"}>{"Title — A to Z"}</option>
                <option value={"title_desc"}>{"Title — Z to A"}</option>
                <option value={"location_asc"}>{"Location — A to Z"}</option>
                <option value={"location_desc"}>{"Location — Z to A"}</option>
                <option value={"status"}>{"Status — Ongoing, Upcoming, Completed"}</option>
              </select>
            </label>
          </div>
        </details>
      </div>
      <div className="table-responsive cabecs-table-panel">
        <table className={"table table-bordered"} id={"eventsTable"}>
          <thead>
            <tr>
              <th>{"Title"}</th>
              <th>{"Date & Time"}</th>
              <th>{"Location"}</th>
              <th>{"Status"}</th>
              <th scope={"col"} className={"event-actions-column"}>{"Actions"}</th>
            </tr>
          </thead>
          <tbody id={"eventsTableBody"}>
            <tr>
              <td colSpan={5} className={"text-center text-muted"}>
                <i className={"fas fa-spinner fa-spin"} />
                {" Loading events... "}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
