export function EventModal() {
  return (
    <div className="modal fade" id="createEventModal" tabIndex={-1} aria-labelledby="createEventTitle">
      <div className="modal-dialog modal-lg">
        <form className="modal-content" id="createEventForm">
          <div className="modal-header">
            <h2 className="modal-title" id="createEventTitle">Create Event</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className="modal-body cabecs-form-stack">
            <fieldset className="cabecs-form-section">
              <legend>Event details</legend>
              <div className="cabecs-form-grid">
                <label className="form-label cabecs-form-wide">
                  Event title *
                  <input className="form-control" name="title" required maxLength={200} />
                </label>
                <div>
                  <label className="form-label" htmlFor="eventLocationSelect">Location</label>
                  <div className="cabecs-form-control-action">
                    <select className="form-select" name="location" id="eventLocationSelect">
                      <option value="">Select location</option>
                    </select>
                    <button className="btn btn-outline-secondary" type="button" data-bs-toggle="modal"
                      data-bs-target="#createLocationModal" aria-label="Add location">
                      <i className="fas fa-plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="form-label" htmlFor="eventOrganizerSelect">Organizer</label>
                  <div className="cabecs-form-control-action">
                    <select className="form-select" name="organizer" id="eventOrganizerSelect">
                      <option value="">Select organizer</option>
                    </select>
                    <button className="btn btn-outline-secondary" type="button" data-bs-toggle="modal"
                      data-bs-target="#createOrganizerModal" aria-label="Add organizer">
                      <i className="fas fa-plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <label className="form-label cabecs-form-wide">
                  Description
                  <textarea className="form-control" name="description" rows={3} />
                </label>
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Schedule</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Starts *
                  <input type="datetime-local" className="form-control" name="start_time" required />
                </label>
                <label className="form-label">
                  Ends *
                  <input type="datetime-local" className="form-control" name="end_time" required />
                </label>
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Attendance</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Attendance mode
                  <select className="form-select" name="attendance_mode">
                    <option value="staff_scan">Staff scan student QR codes</option>
                    <option value="event_qr">Students scan the event QR code</option>
                  </select>
                </label>
                <label className="form-label" data-event-qr-sign-in hidden>
                  Student sign-in
                  <select className="form-select" name="require_sign_in" defaultValue="true">
                    <option value="true">Require sign-in</option>
                    <option value="false">Allow attendance without signing in</option>
                  </select>
                </label>
              </div>
            </fieldset>
            <fieldset className="cabecs-form-section">
              <legend>Audience</legend>
              <div className="cabecs-form-grid">
                <label className="form-label">
                  Department
                  <select className="form-select" name="target_department" id="eventTargetDepartment">
                    <option value={""}>{"All Departments"}</option>
                    <option value={"BED"}>{"BED"}</option>
                    <option value={"CASE"}>{"CASE"}</option>
                    <option value={"CABECS"}>{"CABECS"}</option>
                    <option value={"COE"}>{"COE"}</option>
                    <option value={"CHAP"}>{"CHAP"}</option>
                  </select>
                </label>
                <label className="form-label">
                  Year level
                  <select className="form-select" name="target_year_level" id="eventTargetYearLevel">
                    <option value={""}>{"All Year Levels"}</option>
                    <option value={"1st Year"}>{"1st Year"}</option>
                    <option value={"2nd Year"}>{"2nd Year"}</option>
                    <option value={"3rd Year"}>{"3rd Year"}</option>
                    <option value={"4th Year"}>{"4th Year"}</option>
                    <option value={"5th Year"}>{"5th Year"}</option>
                    <option value={"Graduate"}>{"Graduate"}</option>
                  </select>
                </label>
                <label className="form-label cabecs-form-wide">
                  Course
                  <select className="form-select" name="target_course" id="eventTargetCourse">
                    <option value={""}>{"All Courses"}</option>
                    <option value={"BSA"}>{"BSA - Bachelor of Science in Accountancy"}</option>
                    <option value={"BSAIS"}>{"BSAIS - Bachelor of Science in Accounting Information System"}</option>
                    <option value={"BSBA-MM"}>{"BSBA-MM - Bachelor of Science in Business Administration – Marketing Management"}</option>
                    <option value={"BSIT"}>{"BSIT - Bachelor of Science in Information Technology"}</option>
                    <option value={"BSTMG"}>{"BSTMG - Bachelor of Science in Tourism Management"}</option>
                    <option value={"BSHM"}>{"BSHM - Bachelor of Science in Hospitality Management"}</option>
                    <option value={"BSPsych"}>{"BSPsych - Bachelor of Science in Psychology"}</option>
                    <option value={"BEEd"}>{"BEEd - Bachelor of Elementary Education (General Education)"}</option>
                    <option value={"BSEd"}>{"BSEd - Bachelor of Secondary Education (English, Math, Filipino)"}</option>
                    <option value={"BCAEd"}>{"BCAEd - Bachelor of Culture and Arts Education"}</option>
                    <option value={"BPEd"}>{"BPEd - Bachelor of Physical Education"}</option>
                    <option value={"TCP"}>{"TCP - Teacher Certificate Program"}</option>
                    <option value={"BSCE"}>{"BSCE - Bachelor of Science in Civil Engineering"}</option>
                    <option value={"BSCHE"}>{"BSCHE - Bachelor of Science in Chemical Engineering"}</option>
                    <option value={"BSME"}>{"BSME - Bachelor of Science in Mechanical Engineering"}</option>
                    <option value={"BSN"}>{"BSN - Bachelor of Science in Nursing"}</option>
                    <option value={"BSMT"}>{"BSMT - Bachelor of Science in Medical Technology"}</option>
                    <option value={"BSP"}>{"BSP - Bachelor of Science in Pharmacy"}</option>
                  </select>
                </label>
              </div>
            </fieldset>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="submit" className="btn btn-primary" form="createEventForm">Create Event</button>
          </div>
        </form>
      </div>
    </div>
  );
}
