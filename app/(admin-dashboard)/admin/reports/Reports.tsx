export function Reports() {
  return (
    <div id={"reports"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>Reports & Analytics</h1>
      </header>
      <div className={"row"}>
        <div className={"col-md-6 mb-4"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Attendance by Event"}</h6>
            </div>
            <div className={"card-body"}>
              <canvas id={"eventAttendanceChart"} />
            </div>
          </div>
        </div>
        <div className={"col-md-6 mb-4"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Monthly Trends"}</h6>
            </div>
            <div className={"card-body"}>
              <canvas id={"monthlyTrendsChart"} />
            </div>
          </div>
        </div>
      </div>
      <section className="mb-4">
        <header className="cabecs-table-heading mb-3">
          <h2 className="fs-5 m-0">Events Analytics</h2>
          <button className={"btn btn-outline-secondary cabecs-export"} type={"button"} data-admin-action={"exportEventsAnalytics"}>
            <i className={"fas fa-download"} aria-hidden={"true"} />
            {" Export CSV "}
          </button>
        </header>
        <dl className="cabecs-report-metrics">
          <div><dt>Total events</dt><dd id="totalEventsAnalytics">0</dd></div>
          <div><dt>Active events</dt><dd id="activeEventsAnalytics">0</dd></div>
          <div><dt>Total attendees</dt><dd id="totalAttendeesAnalytics">0</dd></div>
          <div><dt>Average attendance rate</dt><dd id="avgAttendanceRateAnalytics">0%</dd></div>
        </dl>
        <div className={"cabecs-filters"}>
          <div className={"cabecs-filter-row"}>
            <label className={"cabecs-filter-field"}>
              <span>{"Date range"}</span>
              <select className={"form-select"} id={"eventDateFilter"}>
                <option value={"all"}>{"All Time"}</option>
                <option value={"today"}>{"Today"}</option>
                <option value={"week"}>{"This Week"}</option>
                <option value={"month"}>{"This Month"}</option>
                <option value={"quarter"}>{"This Quarter"}</option>
                <option value={"year"}>{"This Year"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Status"}</span>
              <select className={"form-select"} id={"eventStatusFilter"}>
                <option value={"all"}>{"All Statuses"}</option>
                <option value={"active"}>{"Active"}</option>
                <option value={"completed"}>{"Completed"}</option>
                <option value={"upcoming"}>{"Upcoming"}</option>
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
                <span>{"Sort by"}</span>
                <select className={"form-select"} id={"eventSortBy"}>
                  <option value={"date"}>{"Date"}</option>
                  <option value={"attendance"}>{"Attendance Count"}</option>
                  <option value={"title"}>{"Title"}</option>
                  <option value={"location"}>{"Location"}</option>
                </select>
              </label>
              <fieldset className={"cabecs-report-columns"}>
                <legend>{"Show columns"}</legend>
                <label>
                  <input className={"form-check-input"} type={"checkbox"} id={"togglePresentColumn"} defaultChecked />
                  {" Present"}
                </label>
                <label>
                  <input className={"form-check-input"} type={"checkbox"} id={"toggleLateColumn"} defaultChecked />
                  {" Late"}
                </label>
                <label>
                  <input className={"form-check-input"} type={"checkbox"} id={"toggleAbsentColumn"} defaultChecked />
                  {" Absent"}
                </label>
              </fieldset>
            </div>
          </details>
        </div>
        <div className="table-responsive cabecs-table-panel">
          <table className={"table table-bordered"} id={"eventsAnalyticsTable"}>
            <thead>
              <tr>
                <th>{"Event Title"}</th>
                <th>{"Date & Time"}</th>
                <th>{"Location"}</th>
                <th>{"Status"}</th>
                <th>{"Total Attendees"}</th>
                <th className={"col-present"}>{"Present"}</th>
                <th className={"col-late"}>{"Late"}</th>
                <th className={"col-absent"}>{"Absent"}</th>
                <th>{"Attendance Rate"}</th>
                <th scope={"col"} className={"event-actions-column"}>{"Actions"}</th>
              </tr>
            </thead>
            <tbody id={"eventsAnalyticsTableBody"}>
              <tr>
                <td colSpan={10} className={"text-center text-muted"}>
                  <i className={"fas fa-spinner fa-spin"} />
                  {" Loading events analytics... "}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <div className={"row"}>
        <div className={"col-12"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Detailed Reports"}</h6>
            </div>
            <div className={"card-body"}>
              <div className={"row"}>
                <div className={"col-md-4"}>
                  <button className={"btn btn-outline-primary w-100 mb-2"} id={"generateEventReport"}>
                    <i className={"fas fa-file-pdf"} />
                    {" Event Report "}
                  </button>
                </div>
                <div className={"col-md-4"}>
                  <button className={"btn btn-outline-success w-100 mb-2"} id={"generateUserReport"}>
                    <i className={"fas fa-file-excel"} />
                    {" User Report "}
                  </button>
                </div>
                <div className={"col-md-4"}>
                  <button className={"btn btn-outline-info w-100 mb-2"} id={"generateAttendanceReport"}>
                    <i className={"fas fa-file-csv"} />
                    {" Attendance Report "}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
