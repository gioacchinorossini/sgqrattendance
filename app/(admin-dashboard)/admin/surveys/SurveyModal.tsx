export function SurveyModal() {
  return (
    <div className="modal fade" id="createSurveyModal" tabIndex={-1} aria-labelledby="createSurveyTitle">
      <div className="modal-dialog modal-lg">
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="modal-title" id="createSurveyTitle">Create Survey</h2>
            <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close" />
          </div>
          <div className="modal-body">
            <form id="createSurveyForm" className="cabecs-form-stack">
              <fieldset className="cabecs-form-section">
                <legend>Survey details</legend>
                <div className="cabecs-form-grid">
                  <label className="form-label">Event *
                    <select className="form-select" name="event_id" id="createSurveyEventSelect" required />
                  </label>
                  <label className="form-label">Title *
                    <input className="form-control" name="title" required />
                  </label>
                  <label className="form-label cabecs-form-wide">Description
                    <textarea className="form-control" name="description" rows={2} />
                  </label>
                </div>
              </fieldset>
              <section aria-labelledby="surveyQuestionsHeading">
                <div className="cabecs-page-heading mb-2">
                  <h3 className="fs-6 mb-0" id="surveyQuestionsHeading">Questions</h3>
                  <button type="button" className="btn btn-sm btn-outline-primary" id="addSurveyQuestionBtn">Add Question</button>
                </div>
                <div id="surveyQuestionsContainer" className="cabecs-form-stack" />
              </section>
            </form>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="button" className="btn btn-primary" id="submitCreateSurveyBtn">Create Survey</button>
          </div>
        </div>
      </div>
    </div>
  );
}
