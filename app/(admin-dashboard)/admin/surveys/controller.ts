// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, bootstrap, cleanMarkup, cleanTableRows } from '@/admin-ui/controller';

export default class SurveysController extends AdminController {
    async initialize() {
        this.onActions({
            viewSurveyDetails: id => this.viewSurveyDetails(id),
            deleteSurvey: id => this.deleteSurvey(id),
            removeQuestion: (_id, button) => button.closest('.card')?.remove(),
            addOptionField: (id, button) => { if (id !== undefined) this.addOptionField(button, id); },
        });
        // Surveys page handlers
        this.listen(document.getElementById('refreshSurveysBtn'), 'click', () => {
            this.loadSurveysForEvent();
        });
        this.listen(document.getElementById('surveysEventSelect'), 'change', () => {
            this.loadSurveysForEvent();
        });
        this.listen(document.getElementById('openCreateSurveyModalBtn'), 'click', () => {
            this.populateCreateSurveyEventSelect();
            this.resetCreateSurveyForm();
        });
        this.listen(document.getElementById('addSurveyQuestionBtn'), 'click', () => {
            this.addSurveyQuestionRow();
        });
        this.listen(document.getElementById('submitCreateSurveyBtn'), 'click', () => {
            this.createSurvey();
        });
        await this.loadEvents();
        if (!this.lifecycle.signal.aborted) this.populateSurveysEventSelect();
    }

    populateSurveysEventSelect() {
        const select = document.getElementById('surveysEventSelect');
        if (!select) return;
        const current = select.value;
        select.innerHTML = cleanMarkup((this.events || []).map(e => `<option value="${this.escapeHtml(e.id)}">${this.escapeHtml(e.title)}</option>`).join(''));
        if (current && [...select.options].some(o => o.value === current)) select.value = current;
        if (!select.value && this.events.length > 0) select.value = this.events[0].id;
        this.loadSurveysForEvent();
    }

    populateCreateSurveyEventSelect() {
        const select = document.getElementById('createSurveyEventSelect');
        if (!select) return;
        const current = select.value;
        select.innerHTML = cleanMarkup((this.events || []).map(e => `<option value="${this.escapeHtml(e.id)}">${this.escapeHtml(e.title)}</option>`).join(''));
        if (current && [...select.options].some(o => o.value === current)) select.value = current;
        if (!select.value && this.events.length > 0) select.value = this.events[0].id;
    }

    async loadSurveysForEvent() {
        const select = document.getElementById('surveysEventSelect');
        const eventId = select ? select.value : '';
        const tbody = document.getElementById('surveysTableBody');
        if (!tbody || !eventId) return;
        tbody.innerHTML = cleanTableRows('<tr><td colspan="5" class="text-center text-muted"><i class="fas fa-spinner fa-spin"></i> Loading...</td></tr>');
        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/list_by_event?event_id=${encodeURIComponent(eventId)}`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to load surveys');
            const list = data.surveys || [];
            if (list.length === 0) {
                tbody.innerHTML = cleanTableRows('<tr><td colspan="5" class="text-center text-muted">No surveys for this event</td></tr>');
                return;
            }
            tbody.innerHTML = cleanTableRows(list.map(s => `
                <tr>
                    <td>${this.escapeHtml(s.title)}</td>
                    <td>${this.escapeHtml(s.description || '')}</td>
                    <td><span class="badge ${s.is_active ? 'badge-success' : 'badge-secondary'}">${s.is_active ? 'Active' : 'Inactive'}</span></td>
                    <td>${this.formatDateTime(s.created_at)}</td>
                    <td>
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-secondary" data-admin-action="viewSurveyDetails" data-admin-id="${s.id}"><i class="fas fa-eye"></i></button>
                            <button class="btn btn-outline-danger" data-admin-action="deleteSurvey" data-admin-id="${s.id}"><i class="fas fa-trash"></i></button>
                        </div>
                    </td>
                </tr>
            `).join(''));
        } catch (err) {
            if (this.lifecycle.signal.aborted) return;
            console.error('Failed to load surveys', err);
            tbody.innerHTML = cleanTableRows('<tr><td colspan="5" class="text-danger text-center">Failed to load</td></tr>');
        }
    }

    resetCreateSurveyForm() {
        const form = document.getElementById('createSurveyForm');
        if (!form) return;
        form.reset();
        const container = document.getElementById('surveyQuestionsContainer');
        if (container) container.innerHTML = cleanMarkup('');
        this.addSurveyQuestionRow();
    }

    addSurveyQuestionRow() {
        const container = document.getElementById('surveyQuestionsContainer');
        if (!container) return;
        const idx = container.children.length;
        const row = document.createElement('div');
        row.className = 'card';
        row.innerHTML = cleanMarkup(`
            <div class="card-body">
                <div class="row g-3 align-items-end">
                    <div class="col-md-7">
                        <label class="form-label w-100">Question
                            <input type="text" class="form-control" name="q_${idx}_text" required />
                        </label>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label w-100">Answer type
                        <select class="form-select" name="q_${idx}_type">
                            <option value="single_choice">Single choice</option>
                            <option value="multiple_choice">Multiple choice</option>
                            <option value="text">Text</option>
                        </select>
                        </label>
                    </div>
                    <div class="col-md-2 text-end">
                        <button type="button" class="btn btn-outline-danger btn-sm mb-2" data-admin-action="removeQuestion" aria-label="Remove question"><i class="fas fa-trash" aria-hidden="true"></i></button>
                    </div>
                </div>
                <div class="mt-3" data-options-container>
                    <div class="small text-muted mb-2">Options for choice questions</div>
                    <div class="cabecs-survey-options">
                        <input type="text" class="form-control" placeholder="Option 1" aria-label="Option 1" name="q_${idx}_opt_0" />
                        <input type="text" class="form-control" placeholder="Option 2" aria-label="Option 2" name="q_${idx}_opt_1" />
                        <button type="button" class="btn btn-outline-secondary btn-sm" data-admin-action="addOptionField" data-admin-id="${idx}">Add option</button>
                    </div>
                </div>
            </div>`);
        container.appendChild(row);
    }

    addOptionField(btn, idx) {
        const row = btn.closest('.card');
        if (!row) return;
        const optionsContainer = row.querySelector('[data-options-container]');
        const count = optionsContainer.querySelectorAll('input[type="text"]').length;
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'form-control';
        input.placeholder = `Option ${count + 1}`;
        input.setAttribute('aria-label', input.placeholder);
        input.name = `q_${idx}_opt_${count}`;
        btn.parentElement.insertBefore(input, btn);
    }

    async createSurvey() {
        const form = document.getElementById('createSurveyForm');
        const fd = new FormData(form);
        const eventId = fd.get('event_id');
        const title = (fd.get('title') || '').toString().trim();
        const description = (fd.get('description') || '').toString().trim();
        if (!eventId || !title) {
            this.showNotification('Event and title are required', 'error');
            return;
        }
        // Build questions
        const container = document.getElementById('surveyQuestionsContainer');
        const cards = container.querySelectorAll('.card');
        const questions = [];
        cards.forEach((card, i) => {
            const text = card.querySelector(`input[name^="q_${i}_text"]`)?.value?.trim() || '';
            const type = card.querySelector(`select[name^="q_${i}_type"]`)?.value || 'single_choice';
            if (!text) return;
            const optionsInputs = card.querySelectorAll(`[name^="q_${i}_opt_"]`);
            const options = Array.from(optionsInputs).map(inp => inp.value.trim()).filter(Boolean);
            if (type !== 'text' && options.length < 2) {
                // need at least two options
                return;
            }
            questions.push({ text, type, ...(type !== 'text' ? { options } : {}) });
        });
        if (questions.length === 0) {
            this.showNotification('Add at least one question', 'error');
            return;
        }

        const payload = {
            event_id: String(eventId),
            title,
            description: description || undefined,
            created_by: 1,
            questions
        };

        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to create survey');
            this.showNotification('Survey created', 'success');
            bootstrap.Modal.getInstance(document.getElementById('createSurveyModal'))?.hide();
            this.loadSurveysForEvent();
        } catch (err) {
            console.error('Failed to create survey', err);
            this.showNotification('Failed to create survey: ' + err.message, 'error');
        }
    }

    async deleteSurvey(id) {
        if (!confirm('Delete this survey? This will remove all responses.')) return;
        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/delete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to delete survey');
            this.showNotification('Survey deleted', 'success');
            this.loadSurveysForEvent();
        } catch (err) {
            console.error('Failed to delete survey', err);
            this.showNotification('Failed to delete survey: ' + err.message, 'error');
        }
    }

    async viewSurveyDetails(id) {
        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/details?survey_id=${encodeURIComponent(id)}`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to load survey');
            const s = data.survey;
            // Build simple modal with questions & actions
            const modal = document.createElement('div');
            modal.className = 'modal fade';
            modal.innerHTML = cleanMarkup(`
              <div class="modal-dialog modal-lg">
                <div class="modal-content">
                  <div class="modal-header">
                    <h5 class="modal-title"><i class="fas fa-clipboard-list"></i> ${this.escapeHtml(s.title)}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body">
                    <div class="mb-2 text-muted">Event #${s.event_id} • Created by ${s.created_by} • ${this.formatDateTime(s.created_at)}</div>
                    ${s.description ? `<p>${this.escapeHtml(s.description)}</p>` : ''}
                    <h6>Questions</h6>
                    ${(s.questions || []).map((q, idx) => `
                      <div class="mb-2">
                        <div class="fw-semibold">${idx+1}. ${this.escapeHtml(q.question_text)}</div>
                        <div class="small text-muted">Type: ${q.question_type}</div>
                        ${(q.options || []).length ? `<ul class="mb-0">${q.options.map(o => `<li>${this.escapeHtml(o.option_text)}</li>`).join('')}</ul>` : ''}
                      </div>
                    `).join('')}
                  </div>
                  <div class="modal-footer">
                    <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Close</button>
                    <button type="button" class="btn btn-outline-info" id="viewSurveyStatsBtn"><i class="fas fa-chart-bar"></i> Statistics</button>
                    <button type="button" class="btn btn-outline-primary" id="viewSurveyResponsesBtn"><i class="fas fa-list"></i> Responses</button>
                  </div>
                </div>
              </div>`);
            this.mountOverlay(modal);
            const m = new bootstrap.Modal(modal);
            m.show();
            modal.addEventListener('hidden.bs.modal', () => modal.remove());
            modal.querySelector('#viewSurveyStatsBtn')?.addEventListener('click', async () => {
              await this.showSurveyStats(id);
            });
            modal.querySelector('#viewSurveyResponsesBtn')?.addEventListener('click', async () => {
              await this.showSurveyResponses(id);
            });
        } catch (err) {
            console.error('Failed to load survey', err);
            this.showNotification('Failed to load survey: ' + err.message, 'error');
        }
    }

    async showSurveyStats(id) {
        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/stats?survey_id=${encodeURIComponent(id)}`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to load stats');
            const questions = data.questions || [];
            const modal = document.createElement('div');
            modal.className = 'modal fade';
            modal.innerHTML = cleanMarkup(`
              <div class="modal-dialog modal-lg">
                <div class="modal-content">
                  <div class="modal-header">
                    <h5 class="modal-title"><i class="fas fa-chart-bar"></i> Survey Statistics</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body">
                    <div class="mb-3">Total submissions: <strong>${data.total_submissions || 0}</strong></div>
                    ${questions.map((q, idx) => `
                      <div class="mb-3">
                        <div class="fw-semibold">${idx+1}. ${this.escapeHtml(q.text)}</div>
                        ${q.type === 'text' ? `<div class="text-muted">Text answers: ${q.text_answer_count || 0}</div>` : `
                        ${(q.options || []).map(o => `
                          <div class="d-flex align-items-center gap-2 my-1">
                            <div class="flex-grow-1">
                              <div class="progress" style="height: 14px;">
                                <div class="progress-bar" role="progressbar" style="width: ${(data.total_submissions>0?Math.round((o.count||0)/data.total_submissions*100):0)}%"></div>
                              </div>
                            </div>
                            <div style="width: 160px;" class="text-end small">${this.escapeHtml(o.text)} (${o.count||0})</div>
                          </div>
                        `).join('')}
                        `}
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>`);
            this.mountOverlay(modal);
            const m = new bootstrap.Modal(modal);
            m.show();
            modal.addEventListener('hidden.bs.modal', () => modal.remove());
        } catch (err) {
            console.error('Failed to load stats', err);
            this.showNotification('Failed to load stats: ' + err.message, 'error');
        }
    }

    async showSurveyResponses(id) {
        try {
            const res = await this.request(`${this.apiBaseUrl}/surveys/responses?survey_id=${encodeURIComponent(id)}`);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to load responses');
            const responses = data.responses || [];
            const modal = document.createElement('div');
            modal.className = 'modal fade';
            modal.innerHTML = cleanMarkup(`
              <div class="modal-dialog modal-lg">
                <div class="modal-content">
                  <div class="modal-header">
                    <h5 class="modal-title"><i class="fas fa-list"></i> Survey Responses</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                  </div>
                  <div class="modal-body">
                    ${responses.length === 0 ? '<div class="text-muted">No responses</div>' : responses.map(r => `
                      <div class="mb-3 p-2 border rounded">
                        <div class="small text-muted">User ${r.user_id} • ${r.submitted_at}</div>
                        ${(r.answers||[]).map(a => `
                          <div class="small">Q${a.question_id}: ${this.escapeHtml(a.option_text || a.answer_text || '-')}</div>
                        `).join('')}
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>`);
            this.mountOverlay(modal);
            const m = new bootstrap.Modal(modal);
            m.show();
            modal.addEventListener('hidden.bs.modal', () => modal.remove());
        } catch (err) {
            console.error('Failed to load responses', err);
            this.showNotification('Failed to load responses: ' + err.message, 'error');
        }
    }
}
