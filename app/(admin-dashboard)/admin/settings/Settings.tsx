export function Settings() {
  return (
    <div id={"settings"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>System Settings</h1>
      </header>
      <div className={"row"}>
        <div className={"col-md-8"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Attendance Settings"}</h6>
            </div>
            <div className={"card-body"}>
              <div className={"row mb-4"}>
                <div className={"col-md-8"}>
                  <h6 className={"mb-3"}>{"Auto Status Detection"}</h6>
                  <p className={"text-muted mb-3"}>{"Automatically detect late arrivals and early departures based on event timing"}</p>
                  <div className={"form-check form-switch"}>
                    <input className={"form-check-input"} type={"checkbox"} id={"autoStatusToggle"} style={{"width":"3rem","height":"1.5rem"}} />
                    <label className={"form-check-label ms-2"} htmlFor={"autoStatusToggle"}>
                      <strong>{"Enable Auto Status Detection"}</strong>
                    </label>
                  </div>
                  <div className={"mt-3"} id={"autoStatusDetails"}>
                    <div className={"alert alert-info"}>
                      <i className={"fas fa-info-circle"} />
                      <strong>{"Features:"}</strong>
                      <ul className={"mb-0 mt-2"}>
                        <li>
                          <strong>{"Late Detection:"}</strong>
                          {" Automatically mark students as \"late\" if they arrive more than 15 minutes after event start time"}
                        </li>
                        <li>
                          <strong>{"Early Departure Detection:"}</strong>
                          {" Automatically mark students as \"left early\" if they leave before event end time"}
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
                <div className={"col-md-4"}>
                  <div className={"text-center"}>
                    <div className={"status-indicator"} id={"statusIndicator"}>
                      <i className={"fas fa-toggle-off fa-3x text-muted"} />
                    </div>
                    <p className={"mt-2 text-muted"} id={"statusText"}>{"Disabled"}</p>
                  </div>
                </div>
              </div>
              <hr />
              <div className={"row mb-4"}>
                <div className={"col-md-6"}>
                  <label className={"form-label"}>{"Late Arrival Grace Period (minutes)"}</label>
                  <input type={"number"} className={"form-control"} id={"lateGracePeriod"} defaultValue={"15"} min={"0"} max={"60"} disabled />
                  <small className={"text-muted"}>{"Time allowed after event start before marking as late"}</small>
                </div>
                <div className={"col-md-6"}>
                  <label className={"form-label"}>{"Status Update Frequency"}</label>
                  <select className={"form-select"} id={"updateFrequency"} disabled>
                    <option value={"realtime"}>{"Real-time (immediate)"}</option>
                    <option value={"batch"}>{"Batch (every 5 minutes)"}</option>
                    <option value={"manual"}>{"Manual (admin approval)"}</option>
                  </select>
                  <small className={"text-muted"}>{"How often status updates are processed"}</small>
                </div>
              </div>
              <div className={"row"}>
                <div className={"col-12"}>
                  <button type={"button"} className={"btn btn-primary"} id={"saveSettings"} disabled>
                    <i className={"fas fa-save"} />
                    {" Save Settings "}
                  </button>
                  <button type={"button"} className={"btn btn-outline-secondary"} id={"resetSettings"}>
                    <i className={"fas fa-undo"} />
                    {" Reset to Default "}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className={"col-md-4"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Current Status"}</h6>
            </div>
            <div className={"card-body"}>
              <div className={"mb-3"}>
                <h6>{"System Status"}</h6>
                <span className={"badge bg-success"} id={"systemStatus"}>{"Active"}</span>
              </div>
              <div className={"mb-3"}>
                <h6>{"Auto Detection"}</h6>
                <span className={"badge bg-secondary"} id={"detectionStatus"}>{"Disabled"}</span>
              </div>
              <div className={"mb-3"}>
                <h6>{"Last Updated"}</h6>
                <small className={"text-muted"} id={"lastUpdated"}>{"Never"}</small>
              </div>
              <div className={"mb-3"}>
                <h6>{"Total Events Today"}</h6>
                <span className={"text-primary"} id={"todayEvents"}>{"0"}</span>
              </div>
            </div>
          </div>
          <div className={"card shadow mt-3"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Quick Actions"}</h6>
            </div>
            <div className={"card-body"}>
              <button type={"button"} className={"btn btn-outline-warning btn-sm w-100 mb-2"} id={"testDetection"}>
                <i className={"fas fa-vial"} />
                {" Test Detection "}
              </button>
              <button type={"button"} className={"btn btn-outline-info btn-sm w-100 mb-2"} id={"viewLogs"}>
                <i className={"fas fa-list"} />
                {" View Logs "}
              </button>
              <button type={"button"} className={"btn btn-outline-danger btn-sm w-100"} id={"emergencyDisable"}>
                <i className={"fas fa-stop-circle"} />
                {" Emergency Disable "}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
