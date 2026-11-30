export function QrScanner() {
  return (
    <div id={"qr-scanner"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>QR Code Scanner</h1>
      </header>
      <div className={"row"}>
        <div className={"col-md-8"}>
          <div className={"card shadow"}>
            <div className={"card-body"}>
              <div className={"row mb-3"}>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Select Event:"}</label>
                  <select className={"form-select"} id={"qrScannerEventSelect"}>
                    <option value={""}>{"Choose an event..."}</option>
                  </select>
                </div>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Scanner Status:"}</label>
                  <div className={"d-flex align-items-center"}>
                    <span className={"badge bg-secondary me-2"} id={"scannerStatus"}>{"Inactive"}</span>
                    <button className={"btn btn-sm btn-outline-primary"} id={"toggleScannerBtn"}>
                      <i className={"fas fa-play"} />
                      {" Start Scanner "}
                    </button>
                  </div>
                </div>
                <div className={"col-md-4"}>
                  <label className={"form-label"}>{"Mode:"}</label>
                  <div className={"d-flex align-items-center"}>
                    <div className={"form-check form-switch me-3"}>
                      <input className={"form-check-input"} type={"checkbox"} id={"checkoutModeToggle"} />
                      <label className={"form-check-label"} htmlFor={"checkoutModeToggle"}>{" Checkout Mode "}</label>
                    </div>
                    <div className={"form-check form-switch"}>
                      <input className={"form-check-input"} type={"checkbox"} id={"offlineModeToggle"} />
                      <label className={"form-check-label"} htmlFor={"offlineModeToggle"}>{" Offline Mode "}</label>
                    </div>
                  </div>
                </div>
              </div>
              <div className={"text-center"}>
                <div id={"scannerContainer"} className={"scanner-container"}>
                  <div id={"scannerPlaceholder"} className={"scanner-placeholder"}>
                    <i className={"fas fa-qrcode fa-4x text-muted mb-3"} />
                    <p className={"text-muted"}>{"Click \"Start Scanner\" to begin scanning QR codes"}</p>
                  </div>
                  <video id={"scannerVideo"} className={"scanner-video"} style={{"display":"none"}} />
                  <canvas id={"scannerCanvas"} className={"scanner-canvas"} style={{"display":"none"}} />
                </div>
                <div className={"mt-3"}>
                  <div className={"alert alert-info"} id={"scannerInfo"} style={{"display":"none"}}>
                    <i className={"fas fa-info-circle"} />
                    <span id={"scannerInfoText"}>{"Scanner is ready"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div id={"duplicateMessageOverlay"} className={"scanner-overlay"} style={{"display":"none"}}>
          <div className={"scanner-overlay-content"}>
            <div className={"scanner-overlay-card"}>
              <div className={"text-center"}>
                <i className={"fas fa-repeat fa-3x text-warning mb-3"} />
                <h5>{"Same QR Code"}</h5>
                <p className={"text-muted"}>{"Waiting for different student"}</p>
                <div className={"loading-dots"}>
                  <span />
                  <span />
                  <span />
                </div>
                <button className={"btn btn-warning mt-3"} data-admin-action={"dismissDuplicateMessage"}>{" Dismiss "}</button>
              </div>
            </div>
          </div>
        </div>
        <div id={"successMessageOverlay"} className={"scanner-overlay"} style={{"display":"none"}}>
          <div className={"scanner-overlay-content"}>
            <div className={"scanner-overlay-card"}>
              <div className={"text-center"}>
                <i id={"successIcon"} className={"fas fa-check-circle fa-3x text-success mb-3"} />
                <h5 id={"successTitle"}>{"CHECKED IN"}</h5>
                <p id={"successStudentName"} className={"fw-bold"} />
                <p className={"text-muted"}>{"Successfully checked in!"}</p>
                <div className={"cooldown-timer"}>
                  <i className={"fas fa-timer"} />
                  <span id={"cooldownSeconds"}>{"2"}</span>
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
              <div id={"recentScansList"}>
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
              <form id={"manualEntryForm"}>
                <div className={"mb-3"}>
                  <label className={"form-label"}>{"Student ID:"}</label>
                  <input type={"text"} className={"form-control"} id={"manualStudentId"} placeholder={"Enter student ID"} />
                </div>
                <div className={"mb-3"}>
                  <label className={"form-label"}>{"Event:"}</label>
                  <select className={"form-select"} id={"manualEventSelect"}>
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
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Test QR Code"}</h6>
            </div>
            <div className={"card-body"}>
              <div className={"mb-3"}>
                <label className={"form-label"}>{"Generate Test QR Code:"}</label>
                <div className={"input-group"}>
                  <input type={"text"} className={"form-control"} id={"testQRInput"} placeholder={"Enter student ID for test QR"} defaultValue={"2021-001"} />
                  <button className={"btn btn-outline-secondary"} type={"button"} id={"generateTestQRBtn"}>
                    <i className={"fas fa-qrcode"} />
                  </button>
                </div>
              </div>
              <div id={"testQRCode"} className={"text-center"}>
                <p className={"text-muted"}>{"Click generate to create a test QR code"}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
