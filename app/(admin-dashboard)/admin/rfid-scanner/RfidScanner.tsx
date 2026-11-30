export function RfidScanner() {
  return (
    <div id={"rfid-scanner"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>RFID/NFC Scanner</h1>
      </header>
      <div className={"row"}>
        <div className={"col-md-8"}>
          <div className={"card shadow"}>
            <div className={"card-body"}>
              <div className={"row mb-3"}>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Select Event:"}</label>
                  <select className={"form-select"} id={"rfidScannerEventSelect"}>
                    <option value={""}>{"Choose an event..."}</option>
                  </select>
                </div>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Scanner Status:"}</label>
                  <div className={"d-flex align-items-center"}>
                    <span className={"badge bg-secondary me-2"} id={"rfidScannerStatus"}>{"Inactive"}</span>
                    <button className={"btn btn-sm btn-outline-primary"} id={"toggleRFIDScannerBtn"}>
                      <i className={"fas fa-play"} />
                      {" Start Scanner "}
                    </button>
                  </div>
                </div>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Mode:"}</label>
                  <div className={"d-flex align-items-center"}>
                    <div className={"form-check form-switch me-3"}>
                      <input className={"form-check-input"} type={"checkbox"} id={"rfidCheckoutModeToggle"} />
                      <label className={"form-check-label"} htmlFor={"rfidCheckoutModeToggle"}>{" Checkout Mode "}</label>
                    </div>
                    <div className={"form-check form-switch"}>
                      <input className={"form-check-input"} type={"checkbox"} id={"rfidOfflineModeToggle"} />
                      <label className={"form-check-label"} htmlFor={"rfidOfflineModeToggle"}>{" Offline Mode "}</label>
                    </div>
                  </div>
                </div>
              </div>
              <div className={"text-center"}>
                <div id={"rfidScannerContainer"} className={"scanner-container"}>
                  <div id={"rfidScannerPlaceholder"} className={"scanner-placeholder"}>
                    <i className={"fas fa-credit-card fa-4x text-muted mb-3"} />
                    <p className={"text-muted"}>{"Click \"Start Scanner\" to begin scanning RFID/NFC tags"}</p>
                    <p className={"text-muted small"}>{"Note: NFC requires HTTPS or localhost"}</p>
                  </div>
                </div>
                <div className={"mt-3"}>
                  <div className={"alert alert-info"} id={"rfidScannerInfo"} style={{"display":"none"}}>
                    <i className={"fas fa-info-circle"} />
                    <span id={"rfidScannerInfoText"}>{"Scanner is ready"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id={"rfidDuplicateMessageOverlay"} className={"scanner-overlay"} style={{"display":"none"}}>
          <div className={"scanner-overlay-content"}>
            <div className={"scanner-overlay-card"}>
              <div className={"text-center"}>
                <i className={"fas fa-repeat fa-3x text-warning mb-3"} />
                <h5>{"Same Tag"}</h5>
                <p className={"text-muted"}>{"Waiting for different tag"}</p>
                <div className={"loading-dots"}>
                  <span />
                  <span />
                  <span />
                </div>
                <button className={"btn btn-warning mt-3"} data-admin-action={"dismissRFIDDuplicateMessage"}>{" Dismiss "}</button>
              </div>
            </div>
          </div>
        </div>
        <div id={"rfidSuccessMessageOverlay"} className={"scanner-overlay"} style={{"display":"none"}}>
          <div className={"scanner-overlay-content"}>
            <div className={"scanner-overlay-card"}>
              <div className={"text-center"}>
                <i id={"rfidSuccessIcon"} className={"fas fa-check-circle fa-3x text-success mb-3"} />
                <h5 id={"rfidSuccessTitle"}>{"CHECKED IN"}</h5>
                <p id={"rfidSuccessStudentName"} className={"fw-bold"} />
                <p className={"text-muted"}>{"Successfully checked in!"}</p>
                <div className={"cooldown-timer"}>
                  <i className={"fas fa-timer"} />
                  <span id={"rfidCooldownSeconds"}>{"2"}</span>
                  {" seconds remaining "}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className={"col-md-4"}>
          <div className={"card shadow"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Recent Scans"}</h6>
            </div>
            <div className={"card-body"}>
              <div id={"rfidRecentScansList"}>
                <div className={"text-center text-muted"}>
                  <i className={"fas fa-info-circle"} />
                  {" No scans yet "}
                </div>
              </div>
            </div>
          </div>
          <div className={"card shadow mt-3"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Manual Entry"}</h6>
            </div>
            <div className={"card-body"}>
              <form id={"rfidManualEntryForm"}>
                <div className={"mb-3"}>
                  <label className={"form-label"}>{"Student ID:"}</label>
                  <input type={"text"} className={"form-control"} id={"rfidManualStudentId"} placeholder={"Enter student ID"} />
                </div>
                <div className={"mb-3"}>
                  <label className={"form-label"}>{"Event:"}</label>
                  <select className={"form-select"} id={"rfidManualEventSelect"}>
                    <option value={""}>{"Select event..."}</option>
                  </select>
                </div>
                <button type={"submit"} className={"btn btn-primary w-100"}>
                  <i className={"fas fa-plus"} />
                  {" Mark Attendance "}
                </button>
              </form>
            </div>
          </div>
          <div className={"card shadow mt-3"}>
            <div className={"card-header"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"NFC Availability"}</h6>
            </div>
            <div className={"card-body"}>
              <div id={"nfcAvailabilityStatus"}>
                <div className={"text-center"}>
                  <i className={"fas fa-spinner fa-spin"} />
                  {" Checking NFC availability... "}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
