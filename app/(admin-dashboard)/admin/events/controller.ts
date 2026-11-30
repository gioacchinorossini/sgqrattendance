// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, bootstrap, cleanMarkup, cleanTableRows, loadChart } from '@/admin-ui/controller';
import LocationsController from '../locations/controller';
import OrganizersController from '../organizers/controller';

export default class EventsController extends AdminController {
    private readonly locations = new LocationsController();
    private readonly organizers = new OrganizersController();

    async initialize() {
        this.locations.bind();
        this.organizers.bind();
        this.bindFilters();
        this.onActions({
            showEventDetails: id => this.showEventDetails(id),
            editEvent: id => this.editEvent(id),
            deleteEvent: id => this.deleteEvent(id),
            showEventQr: id => this.showEventQr(id),
            clearFilters: id => this.clearFilters(id),
            clearEventFilters: id => this.clearEventFilters(id),
            deleteAttendance: (id, button) => {
                const { adminName, adminEvent } = button.dataset;
                if (id && /^\d+$/.test(adminEvent ?? '')) this.deleteAttendance(id, adminName, adminEvent);
            },
        });
        // Forms
        const createForm = document.getElementById('createEventForm');
        this.bindEventQrSignIn(createForm);
        this.listen(createForm, 'submit', (e) => {
            e.preventDefault();
            this.createEvent();
        });
        // Events page filters
        this.listen(document.getElementById('eventsStatusFilter'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.status = e.target.value || '';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('eventsLocationFilter'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.location = e.target.value || '';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('eventsOrganizerFilter'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.organizer = e.target.value || '';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('eventsFromDate'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.fromDate = e.target.value || '';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('eventsToDate'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.toDate = e.target.value || '';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('eventsSortBy'), 'change', (e) => {
            this.eventFilters = this.eventFilters || {};
            this.eventFilters.sort = e.target.value || 'latest';
            this.applyEventFilters();
        });
        this.listen(document.getElementById('createEventModal'), 'show.bs.modal', () => {
            void this.locations.loadLocations();
            void this.organizers.loadOrganizers();
        });
        await this.loadEvents();
    }

    bindEventQrSignIn(form) {
        const mode = form.querySelector('[name="attendance_mode"]');
        const signIn = form.querySelector('[data-event-qr-sign-in]');
        const update = () => { signIn.hidden = mode.value !== 'event_qr'; };
        this.listen(mode, 'change', update);
        update();
    }

    onDispose() {
        this.locations.dispose();
        this.organizers.dispose();
    }

    async loadEvents() {
        await super.loadEvents();
        if (this.lifecycle.signal.aborted) return;
        this.populateEventsFilterOptions();
        this.applyEventFilters();
    }

    updateEventsTable() {
        const tbody = document.getElementById('eventsTableBody');
        if (!tbody) return;
        const list = (this.filteredEvents && Array.isArray(this.filteredEvents)) ? this.filteredEvents : this.events;
        if (!list || list.length === 0) {
            tbody.innerHTML = cleanTableRows('<tr><td colspan="5" class="text-center text-muted">No events found</td></tr>');
            return;
        }

        tbody.innerHTML = cleanTableRows(list.map(event => {
            const status = this.computeEventStatus(event);
            const statusBadgeClass = status === 'active' || status === 'ongoing' ? 'badge-success'
                : status === 'upcoming' ? 'badge-info'
                : status === 'completed' ? 'badge-secondary'
                : (event.is_active ? 'badge-success' : 'badge-secondary');
            const statusLabel = status === 'ongoing' ? 'Ongoing' : (status ? status.charAt(0).toUpperCase() + status.slice(1) : (event.is_active ? 'Active' : 'Inactive'));
            // Build restriction badges
            const restrictionBadges = [];
            if (event.target_department) {
                restrictionBadges.push(`<span class="badge badge-warning me-1" title="Department Restricted"><i class="fas fa-building"></i> ${event.target_department}</span>`);
            }
            if (event.target_course) {
                restrictionBadges.push(`<span class="badge badge-danger me-1" title="Course Restricted"><i class="fas fa-book"></i> ${event.target_course}</span>`);
            }
            if (event.target_year_level) {
                restrictionBadges.push(`<span class="badge badge-info me-1" title="Year Level Restricted"><i class="fas fa-graduation-cap"></i> ${event.target_year_level}</span>`);
            }
            const restrictionHtml = restrictionBadges.length > 0 ? 
                `<div class="mt-1">${restrictionBadges.join('')}</div>` : '';
            return `
            <tr>
                <td>
                    <div>${event.title}</div>
                    <small class="text-muted">${event.attendance_mode === 'event_qr' ? 'Students scan event QR' : 'Staff scan student QR'}${event.attendance_mode === 'event_qr' && event.require_sign_in === false ? ' · No sign-in required' : ''}</small>
                    ${restrictionHtml}
                </td>
                <td>
                    <div>${this.formatDateTime(event.start_time)}</div>
                    <small class="text-muted">to ${this.formatDateTime(event.end_time)}</small>
                </td>
                <td>${event.location || 'N/A'}</td>
                <td>
                    <span class="badge ${statusBadgeClass}">
                        ${statusLabel}
                    </span>
                </td>
                <td class="event-actions-column event-actions-cell">
                    <div class="event-actions" role="group" aria-label="Event actions">
                        ${event.is_active && event.attendance_mode === 'event_qr' ? `<button type="button" class="btn event-action event-action-qr"
                            data-admin-action="showEventQr" data-admin-id="${event.id}" aria-label="Show event QR" title="Show event QR">
                            <i class="fas fa-qrcode" aria-hidden="true"></i><span class="event-action-label">QR</span>
                        </button>` : ''}
                        <button type="button" class="btn event-action" data-admin-action="showEventDetails" data-admin-id="${event.id}"
                            aria-label="View event details" title="View event details">
                            <i class="fas fa-eye" aria-hidden="true"></i><span class="event-action-label">Details</span>
                        </button>
                        <button type="button" class="btn event-action" data-admin-action="editEvent" data-admin-id="${event.id}"
                            aria-label="Edit event" title="Edit event">
                            <i class="fas fa-pen" aria-hidden="true"></i><span class="event-action-label">Edit</span>
                        </button>
                        <button type="button" class="btn event-action event-action-delete" data-admin-action="deleteEvent" data-admin-id="${event.id}"
                            aria-label="Delete event" title="Delete event">
                            <i class="fas fa-trash" aria-hidden="true"></i><span class="event-action-label">Delete</span>
                        </button>
                    </div>
                </td>
            </tr>
            `;
        }).join(''));
    }

    computeEventStatus(event) {
        try {
            const now = new Date();
            const start = new Date(String(event.start_time).replace(' ', 'T'));
            const end = new Date(String(event.end_time).replace(' ', 'T'));
            if (now < start) return 'upcoming';
            if (now >= start && now <= end) return 'ongoing';
            return 'completed';
        } catch (_) {
            return event.is_active ? 'active' : 'inactive';
        }
    }

    populateEventsFilterOptions() {
        this.eventFilters ??= {};
        this.populateDateFilters('events', this.events.map(event => event.start_time.slice(0, 10)), this.eventFilters);
        const locations = Array.from(new Set((this.events || []).map(e => (e.location || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
        const organizers = Array.from(new Set((this.events || []).map(e => (e.organizer || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));

        const locSelect = document.getElementById('eventsLocationFilter');
        if (locSelect) {
            const current = locSelect.value;
            locSelect.innerHTML = cleanMarkup('<option value="">All Locations</option>' + locations.map(l => `<option value="${this.escapeHtml(l)}">${this.escapeHtml(l)}</option>`).join(''));
            if (current && [...locSelect.options].some(o => o.value === current)) locSelect.value = current;
        }
        const orgSelect = document.getElementById('eventsOrganizerFilter');
        if (orgSelect) {
            const current = orgSelect.value;
            orgSelect.innerHTML = cleanMarkup('<option value="">All Organizers</option>' + organizers.map(o => `<option value="${this.escapeHtml(o)}">${this.escapeHtml(o)}</option>`).join(''));
            if (current && [...orgSelect.options].some(o => o.value === current)) orgSelect.value = current;
        }
    }

    applyEventFilters() {
        const filters = this.eventFilters || {};
        const { fromDate, toDate } = filters;
        const statusFilter = (filters.status || '').toLowerCase();
        const locationFilter = (filters.location || '').toLowerCase();
        const organizerFilter = (filters.organizer || '').toLowerCase();

        let list = (this.events || []).filter(ev => {
            if (statusFilter) {
                const st = this.computeEventStatus(ev);
                if (String(st).toLowerCase() !== statusFilter) return false;
            }
            if (locationFilter) {
                if (String(ev.location || '').toLowerCase() !== locationFilter) return false;
            }
            if (organizerFilter) {
                if (String(ev.organizer || '').toLowerCase() !== organizerFilter) return false;
            }
            const day = ev.start_time.slice(0, 10);
            if (fromDate && day < fromDate) return false;
            if (toDate && day > toDate) return false;
            return true;
        });

        // Sorting
        const sort = filters.sort || 'latest';
        const compareByDate = (a, b) => new Date(String(a.start_time).replace(' ', 'T')) - new Date(String(b.start_time).replace(' ', 'T'));
        const compareByCreated = (a, b) => new Date(String(a.created_at).replace(' ', 'T')) - new Date(String(b.created_at).replace(' ', 'T'));
        const compareIgnoreCase = (get) => (a, b) => String(get(a) || '').toLowerCase().localeCompare(String(get(b) || '').toLowerCase());
        const statusRank = (ev) => {
            const st = String(this.computeEventStatus(ev)).toLowerCase();
            if (st === 'ongoing') return 0;
            if (st === 'upcoming') return 1;
            if (st === 'completed') return 2;
            return 3;
        };

        list = list.slice();
        switch (sort) {
            case 'oldest':
                list.sort((a, b) => compareByDate(a, b));
                break;
            case 'title_asc':
                list.sort(compareIgnoreCase(e => e.title));
                break;
            case 'title_desc':
                list.sort((a, b) => compareIgnoreCase(e => e.title)(b, a));
                break;
            case 'location_asc':
                list.sort(compareIgnoreCase(e => e.location));
                break;
            case 'location_desc':
                list.sort((a, b) => compareIgnoreCase(e => e.location)(b, a));
                break;
            case 'status':
                list.sort((a, b) => statusRank(a) - statusRank(b));
                break;
            case 'created_newest':
                list.sort((a, b) => compareByCreated(b, a));
                break;
            case 'created_oldest':
                list.sort((a, b) => compareByCreated(a, b));
                break;
            case 'latest':
            default:
                list.sort((a, b) => compareByDate(b, a));
                break;
        }

        this.filteredEvents = list;
        this.updateEventsTable();
    }

    clearEventFilters() {
        this.eventFilters = { status: '', location: '', organizer: '', fromDate: '', toDate: '', sort: 'latest' };
        const ids = ['eventsStatusFilter', 'eventsLocationFilter', 'eventsOrganizerFilter', 'eventsFromDate', 'eventsToDate', 'eventsSortBy'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            if (el.tagName === 'SELECT') el.value = '';
            if (el.tagName === 'INPUT') el.value = '';
        });
        const sortEl = document.getElementById('eventsSortBy');
        if (sortEl) sortEl.value = 'latest';
        this.filteredEvents = null;
        this.applyEventFilters();
    }

    async createEvent() {
        const form = document.getElementById('createEventForm');
        const formData = new FormData(form);
        
        // Convert form data to JSON format that backend expects
        const eventData = {
            title: formData.get('title'),
            description: formData.get('description'),
            start_time: formData.get('start_time'),
            end_time: formData.get('end_time'),
            location: formData.get('location'),
            organizer: formData.get('organizer') || '',
            target_department: formData.get('target_department') || '',
            target_course: formData.get('target_course') || '',
            target_year_level: formData.get('target_year_level') || '',
            attendance_mode: formData.get('attendance_mode'),
            require_sign_in: formData.get('require_sign_in') !== 'false',
        };
        
        try {
            const response = await this.request(`${this.apiBaseUrl}/events/create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(eventData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('Event created successfully!', 'success');
                form.reset();
                form.elements.namedItem('attendance_mode').dispatchEvent(new Event('change'));
                bootstrap.Modal.getInstance(document.getElementById('createEventModal')).hide();
                this.loadEvents();
            } else {
                throw new Error(data.message || 'Failed to create event');
            }
        } catch (error) {
            console.error('Error creating event:', error);
            this.showNotification('Error creating event: ' + error.message, 'error');
        }
    }

    showEventQr(eventId) {
        const event = this.events.find(item => String(item.id) === eventId);
        if (!event || document.getElementById('eventQrModal')) return;
        const modal = document.createElement('div');
        modal.id = 'eventQrModal';
        modal.className = 'modal fade';
        modal.tabIndex = -1;
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog"><div class="modal-content">
                <div class="modal-header"><h5 class="modal-title">Event QR · ${this.escapeHtml(event.title)}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
                <div class="modal-body">
                    <label class="form-label w-100">Attendance action
                        <select class="form-select">
                            <option value="check_in">Check-in</option>
                            <option value="check_out">Check-out</option>
                        </select></label>
                    <div class="text-center"><canvas hidden></canvas><p role="status"></p>
                        <div class="mt-2 p-2 border rounded bg-light d-flex flex-column align-items-center gap-2" data-qr-link-box hidden>
                            <a class="small text-break" target="_blank" rel="noopener noreferrer"></a>
                            <button type="button" class="btn btn-sm btn-outline-secondary">Copy link</button>
                        </div>
                        <p class="small text-muted mt-2 mb-0">Students can scan with their phone camera to open the attendance form.</p>
                    </div>
                </div>
            </div></div>`);
        this.mountOverlay(modal);
        const instance = new bootstrap.Modal(modal);
        const action = modal.querySelector('select');
        const canvas = modal.querySelector('canvas');
        const status = modal.querySelector('[role="status"]');
        const linkBox = modal.querySelector('[data-qr-link-box]');
        const linkAnchor = linkBox.querySelector('a');
        const copyBtn = linkBox.querySelector('button');
        let currentUrl = '';
        copyBtn.addEventListener('click', async () => {
            if (!currentUrl) return;
            try {
                await navigator.clipboard.writeText(currentUrl);
                copyBtn.textContent = 'Copied!';
                this.setTimeout(() => { copyBtn.textContent = 'Copy link'; }, 2000);
            } catch {
                // Clipboard may be unavailable outside secure contexts.
            }
        });
        let timer;
        let request;
        const refresh = async () => {
            clearTimeout(timer);
            request?.abort();
            const current = new AbortController();
            request = current;
            canvas.hidden = true;
            linkBox.hidden = true;
            currentUrl = '';
            status.textContent = 'Getting a QR code…';
            try {
                const params = new URLSearchParams({ eventId, action: action.value });
                const [{ default: QRCode }, response] = await Promise.all([
                    import('qrcode'),
                    this.request('/api/events/qr?' + params, { signal: current.signal }),
                ]);
                const result = await response.json();
                if (!response.ok) throw new Error(result.message);
                if (current.signal.aborted) return;
                const url = new URL(result.url, window.location.origin);
                await QRCode.toCanvas(canvas, url.href, { width: 300, margin: 4 });
                if (current.signal.aborted) return;
                currentUrl = url.href;
                linkAnchor.href = url.href;
                linkAnchor.textContent = url.href;
                copyBtn.textContent = 'Copy link';
                linkBox.hidden = false;
                canvas.hidden = false;
                status.textContent = '';
            } catch (error) {
                if (!current.signal.aborted) status.textContent = error.message || 'Unable to generate the QR code.';
            } finally {
                if (!current.signal.aborted) timer = this.setTimeout(refresh, 45000);
            }
        }
        action.addEventListener('change', refresh);
        modal.addEventListener('hidden.bs.modal', () => {
            request?.abort();
            clearTimeout(timer);
            instance.dispose();
            modal.remove();
        }, { once: true });
        instance.show();
        refresh();
    }

    async showEventDetails(eventId) {
        if (!this.events.length) await this.loadEvents();
        const Chart = await loadChart();
        if (this.lifecycle.signal.aborted) return;
        const event = this.events.find(e => String(e.id) === String(eventId));
        if (!event) {
            this.showNotification('Event not found', 'danger');
            return;
        }

        // Fetch attendees for the event
        let attendances = [];
        try {
            const response = await this.request(`${this.apiBaseUrl}/attendance/list_by_event?eventId=${encodeURIComponent(eventId)}`);
            const data = await response.json();
            if (data.success) {
                attendances = data.attendances || [];
            } else {
                throw new Error(data.message || 'Failed to load event attendees');
            }
        } catch (err) {
            console.error('Error loading event attendees:', err);
            this.showNotification('Error loading event attendees', 'danger');
            return;
        }

        // Compute breakdowns (only those who actually attended: exclude 'absent').
        // Include known fields even when count is 0.
        const attendedForBreakdown = attendances.filter(a => (a.status && a.status !== 'absent'));
        const knownDepartments = ['BED','CASE','CABECS','COE','CHAP'];
        const deptColorMap = {
            'BED': '#e74a3b',
            'CASE': '#1cc88a',
            'CABECS': '#f6c23e',
            'COE': '#ff8c00',
            'CHAP': '#ff6ea8'
        };
        const knownYearLevels = ['1st Year','2nd Year','3rd Year','4th Year'];

        const departmentToCount = {};
        const yearLevelToCount = {};
        // Seed with zeros for known fields
        knownDepartments.forEach(d => { departmentToCount[d] = 0; });
        knownYearLevels.forEach(y => { yearLevelToCount[y] = 0; });
        // Count actual attendees
        attendedForBreakdown.forEach(a => {
            const dept = a.department || 'Unknown';
            const year = a.yearLevel || 'Unknown';
            departmentToCount[dept] = (departmentToCount[dept] || 0) + 1;
            yearLevelToCount[year] = (yearLevelToCount[year] || 0) + 1;
        });
        // Build full ordered lists: known first, then any extra discovered fields
        const deptsInData = Array.from(new Set(attendances.map(a => a.department).filter(Boolean)));
        const extraDepts = deptsInData.filter(d => !knownDepartments.includes(d)).sort();
        const deptOrder = [...knownDepartments, ...extraDepts];

        const yearsInData = Array.from(new Set(attendances.map(a => a.yearLevel).filter(Boolean)));
        const extraYears = yearsInData.filter(y => !knownYearLevels.includes(y)).sort();
        const yearOrder = [...knownYearLevels, ...extraYears];

        const deptPairs = deptOrder.map(d => [d, departmentToCount[d] || 0]);
        const yearPairs = yearOrder.map(y => [y, yearLevelToCount[y] || 0]);

        const deptBreakdownHtml = deptPairs.length ? deptPairs.map(([dept,count]) => `
            <div class="d-flex justify-content-between align-items-center py-1 border-bottom">
                <span>${dept}</span>
                <span class="badge bg-primary">${count}</span>
            </div>
        `).join('') : '<div class="text-muted">No attendees yet</div>';

        const yearBreakdownHtml = yearPairs.length ? yearPairs.map(([year,count]) => `
            <div class="d-flex justify-content-between align-items-center py-1 border-bottom">
                <span>${year}</span>
                <span class="badge bg-primary">${count}</span>
            </div>
        `).join('') : '<div class="text-muted">No attendees yet</div>';

        const deptLabels = deptOrder;
        const deptValues = deptOrder.map(d => departmentToCount[d] || 0);
        const yearLabels = yearOrder;
        const yearValues = yearOrder.map(y => yearLevelToCount[y] || 0);

        // Build attendees rows with user details
        const attendeeRows = attendances.map(a => {
            const user = this.users.find(u => String(u.id) === String(a.studentId));
            const name = a.studentName || (user ? user.name : 'Unknown');
            const studentId = a.studentNumber || user?.student_id || a.studentId;
            const email = user ? user.email : 'N/A';
            const yearLevel = a.yearLevel || 'N/A';
            const department = a.department || 'N/A';
            const gender = a.gender || 'N/A';
            const checkIn = a.checkInTime ? this.formatDateTime(a.checkInTime) : 'Not checked in';
            const checkOut = a.checkOutTime ? this.formatDateTime(a.checkOutTime) : 'Not checked out';
            const statusBadge = `<span class="badge badge-${this.getStatusBadgeClass(a.status)}">${a.status}</span>`;
            return `
                <tr data-year-level="${yearLevel}" data-department="${department}" data-attendance-id="${a.id}">
                    <td>${this.escapeHtml(name)}${a.studentId == null ? ' <span class="badge badge-secondary">Guest</span>' : ''}</td>
                    <td>${this.escapeHtml(studentId)}</td>
                    <td>${email}</td>
                    <td>${yearLevel}</td>
                    <td>${department}</td>
                    <td>${this.escapeHtml(a.course || '—')}</td>
                    <td>${this.escapeHtml(a.section || '—')}</td>
                    <td>${gender}</td>
                    <td>${checkIn}</td>
                    <td>${checkOut}</td>
                    <td>${statusBadge}</td>
                    <td>
                        <button class="btn btn-danger btn-sm" data-admin-action="deleteAttendance" data-admin-id="${a.id}" data-admin-name="${this.escapeHtml(name)}" data-admin-event="${eventId}" title="Delete attendance">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        // Create modal with event details and attendees
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.dataset.modalType = 'eventDetails';
        modal.dataset.modalPayload = String(eventId);
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog modal-xl">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-calendar-alt"></i> ${event.title}
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="row mb-3">
                            <div class="col-md-8">
                                <p class="mb-1"><strong>Date & Time:</strong> ${this.formatDateTime(event.start_time)} <span class="text-muted">to</span> ${this.formatDateTime(event.end_time)}</p>
                                <p class="mb-1"><strong>Location:</strong> ${event.location || 'N/A'}</p>
                                <p class="mb-1"><strong>Description:</strong> ${event.description || 'No description'}</p>
                                <p class="mb-1 text-muted small"><strong>Created:</strong> ${this.formatDateTime(event.created_at)}${event.updated_at ? ` • <strong>Updated:</strong> ${this.formatDateTime(event.updated_at)}` : ''}</p>
                                ${event.target_department || event.target_year_level ? `
                                <p class="mb-1"><strong>Audience Restrictions:</strong> 
                                    ${event.target_department ? `<span class="badge badge-warning me-1"><i class="fas fa-building"></i> ${event.target_department}</span>` : ''}
                                    ${event.target_year_level ? `<span class="badge badge-info me-1"><i class="fas fa-graduation-cap"></i> ${event.target_year_level}</span>` : ''}
                                </p>` : ''}
                            </div>
                            <div class="col-md-4 text-end">
                                <span class="badge ${event.is_active ? 'badge-success' : 'badge-secondary'}">${event.is_active ? 'Active' : 'Inactive'}</span>
                                <div class="mt-2 text-muted">Attendees: ${attendances.length}</div>
                            </div>
                        </div>

                        <!-- Breakdown: Department and Year Level -->
                        <div class="row mb-3">
                            <div class="col-md-6">
                                <div class="card shadow-sm analytics-card">
                                    <div class="card-header py-2">
                                        <h6 class="m-0">By Department (Attended)</h6>
                                    </div>
                                    <div class="card-body p-2">
                                        ${deptBreakdownHtml}
                                        <div class="mt-3">
                                            <canvas id="deptChart-${event.id}" style="max-height:260px"></canvas>
                                        </div>
                                        <div class="mt-2 small" id="deptLegend-${event.id}"></div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="card shadow-sm analytics-card">
                                    <div class="card-header py-2">
                                        <h6 class="m-0">By Year Level (Attended)</h6>
                                    </div>
                                    <div class="card-body p-2">
                                        ${yearBreakdownHtml}
                                        <div class="mt-3">
                                            <canvas id="yearChart-${event.id}" style="max-height:260px"></canvas>
                                        </div>
                                        <div class="mt-2 small" id="yearLegend-${event.id}"></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Filters -->
                        <div class="row mb-3">
                            <div class="col-md-4">
                                <label class="form-label">Filter by Department:</label>
                                <select class="form-select" id="departmentFilter">
                                    <option value="">All Departments</option>
                                    ${[...new Set(attendances.map(a => a.department).filter(d => d))].map(dept => 
                                        `<option value="${dept}">${dept}</option>`
                                    ).join('')}
                                </select>
                            </div>
                            <div class="col-md-4">
                                <label class="form-label">Filter by Year Level:</label>
                                <select class="form-select" id="yearLevelFilter">
                                    <option value="">All Year Levels</option>
                                    ${[...new Set(attendances.map(a => a.yearLevel).filter(y => y))].map(year => 
                                        `<option value="${year}">${year}</option>`
                                    ).join('')}
                                </select>
                            </div>
                            <div class="col-md-4">
                                <label class="form-label">Actions:</label>
                                <div class="d-grid">
                                    <button class="btn btn-outline-secondary btn-sm" data-admin-action="clearFilters">
                                        <i class="fas fa-times"></i> Clear Filters
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div class="table-responsive">
                            <table class="table table-bordered" id="attendeesTable">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Student ID</th>
                                        <th>Email</th>
                                        <th>Year Level</th>
                                        <th>Department</th>
                                        <th>Course</th>
                                        <th>Section</th>
                                        <th>Gender</th>
                                        <th>Check In</th>
                                        <th>Check Out</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${attendeeRows || '<tr><td colspan="12" class="text-center text-muted">No attendees yet</td></tr>'}
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>`);

        this.mountOverlay(modal);
        const bootstrapModal = new bootstrap.Modal(modal);
        bootstrapModal.show();

        modal.addEventListener('hidden.bs.modal', () => {
            modal.remove();
        });

        // Setup filter event listeners after modal is shown
        this.setTimeout(() => {
            const deptFilter = document.getElementById('departmentFilter');
            const yearFilter = document.getElementById('yearLevelFilter');
            
            if (deptFilter) {
                deptFilter.addEventListener('change', () => this.filterAttendees());
            }
            if (yearFilter) {
                yearFilter.addEventListener('change', () => this.filterAttendees());
            }
        }, 100);

        // Initialize bar charts shortly after DOM insert
        this.setTimeout(() => {
            try {
                const deptCanvas = document.getElementById(`deptChart-${event.id}`);
                const yearCanvas = document.getElementById(`yearChart-${event.id}`);
                if (deptCanvas && Chart) {
                    const deptColors = deptLabels.map(l => deptColorMap[l] || '#4e73df');
                    const deptChart = new Chart(deptCanvas.getContext('2d'), {
                        type: 'bar',
                        data: {
                            labels: deptLabels,
                            datasets: [{
                                label: 'Attendees',
                                data: deptValues,
                                backgroundColor: deptColors
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: true } },
                            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                        }
                    });
                    this.charts.eventDetailsDepartment = deptChart;
                    modal.addEventListener('hidden.bs.modal', () => {
                        deptChart.destroy();
                        delete this.charts.eventDetailsDepartment;
                    }, { once: true });
                    // Build legend
                    const deptLegend = document.getElementById(`deptLegend-${event.id}`);
                    if (deptLegend) {
                        deptLegend.innerHTML = cleanMarkup(deptLabels.map((l, idx) => `
                            <span style="display:inline-flex;align-items:center;margin-right:8px;">
                                <span style="display:inline-block;width:10px;height:10px;background:${deptColors[idx]};border-radius:2px;margin-right:6px;"></span>${l}
                            </span>
                        `).join(''));
                    }
                }
                if (yearCanvas && Chart) {
                    const yearChart = new Chart(yearCanvas.getContext('2d'), {
                        type: 'bar',
                        data: {
                            labels: yearLabels,
                            datasets: [{
                                label: 'Attendees',
                                data: yearValues,
                                backgroundColor: '#36b9cc'
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            plugins: { legend: { display: true } },
                            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                        }
                    });
                    this.charts.eventDetailsYear = yearChart;
                    modal.addEventListener('hidden.bs.modal', () => {
                        yearChart.destroy();
                        delete this.charts.eventDetailsYear;
                    }, { once: true });
                    const yearLegend = document.getElementById(`yearLegend-${event.id}`);
                    if (yearLegend) {
                        yearLegend.innerHTML = cleanMarkup(yearLabels.map((l) => `
                            <span style="display:inline-flex;align-items:center;margin-right:8px;">
                                <span style="display:inline-block;width:10px;height:10px;background:#36b9cc;border-radius:2px;margin-right:6px;"></span>${l}
                            </span>
                        `).join(''));
                    }
                }
            } catch (err) {
                console.error('Failed to initialize event detail charts', err);
            }
        }, 150);
    }

    filterAttendees() {
        const deptFilter = document.getElementById('departmentFilter');
        const yearFilter = document.getElementById('yearLevelFilter');
        const tbody = document.getElementById('attendeesTable');
        
        if (!deptFilter || !yearFilter || !tbody) return;
        
        const selectedDept = deptFilter.value;
        const selectedYear = yearFilter.value;
        
        const rows = tbody.querySelectorAll('tbody tr');
        let visibleCount = 0;
        
        rows.forEach(row => {
            const rowDept = row.getAttribute('data-department');
            const rowYear = row.getAttribute('data-year-level');
            
            const deptMatch = !selectedDept || rowDept === selectedDept;
            const yearMatch = !selectedYear || rowYear === selectedYear;
            
            if (deptMatch && yearMatch) {
                row.style.display = '';
                visibleCount++;
            } else {
                row.style.display = 'none';
            }
        });
        
        // Update empty message if needed
        const emptyRow = tbody.querySelector('tr[data-year-level=""]');
        if (emptyRow) {
            emptyRow.style.display = visibleCount === 0 ? '' : 'none';
        }
    }

    clearFilters() {
        const deptFilter = document.getElementById('departmentFilter');
        const yearFilter = document.getElementById('yearLevelFilter');
        
        if (deptFilter) deptFilter.value = '';
        if (yearFilter) yearFilter.value = '';
        
        this.filterAttendees();
    }

    async deleteAttendance(attendanceId, studentName, eventId) {
        // Show confirmation dialog
        const confirmed = confirm(`Are you sure you want to delete the attendance record for ${studentName}? This action cannot be undone.`);
        
        if (!confirmed) {
            return;
        }

        try {
            const response = await this.request(`${this.apiBaseUrl}/attendance/delete`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    attendanceId: attendanceId
                })
            });

            const data = await response.json();
            
            if (data.success) {
                this.showNotification(`Attendance record for ${studentName} has been deleted successfully`, 'success');
                
                // Remove the row from the table
                const row = document.querySelector(`tr[data-attendance-id="${attendanceId}"]`);
                if (row) {
                    row.remove();
                }
                
                // Update the attendee count
                const attendeeCountElement = document.querySelector('.modal-body .text-muted');
                if (attendeeCountElement && attendeeCountElement.textContent.includes('Attendees:')) {
                    const currentCount = parseInt(attendeeCountElement.textContent.match(/Attendees: (\d+)/)[1]);
                    attendeeCountElement.textContent = attendeeCountElement.textContent.replace(
                        `Attendees: ${currentCount}`, 
                        `Attendees: ${currentCount - 1}`
                    );
                }
                
                // If no attendees left, show empty message
                const tbody = document.getElementById('attendeesTable');
                if (tbody && tbody.querySelectorAll('tbody tr').length === 0) {
                    tbody.innerHTML = cleanTableRows('<tr><td colspan="12" class="text-center text-muted">No attendees yet</td></tr>');
                }
                
            } else {
                throw new Error(data.message || 'Failed to delete attendance record');
            }
        } catch (error) {
            console.error('Error deleting attendance:', error);
            this.showNotification(`Error deleting attendance record: ${error.message}`, 'danger');
        }
    }

    async editEvent(eventId) {
        if (!this.events.length) await this.loadEvents();
        if (this.lifecycle.signal.aborted) return;
        const event = this.events.find(e => String(e.id) === String(eventId));
        if (!event) {
            this.showNotification('Event not found', 'danger');
            return;
        }

        // Build edit modal dynamically (mirrors create modal)
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.dataset.modalType = 'editEvent';
        modal.setAttribute('aria-labelledby', 'editEventTitle');
        modal.dataset.modalPayload = String(event.id);
        const startLocal = this.toLocalInputDateTime(event.start_time);
        const endLocal = this.toLocalInputDateTime(event.end_time);
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog modal-lg">
                <form class="modal-content" id="editEventForm">
                    <div class="modal-header">
                        <h2 class="modal-title" id="editEventTitle">Edit Event</h2>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body cabecs-form-stack">
                        <fieldset class="cabecs-form-section">
                            <legend>Event details</legend>
                            <div class="cabecs-form-grid">
                                <label class="form-label cabecs-form-wide">Event title *
                                    <input class="form-control" name="event_title" value="${this.escapeHtml(event.title)}" maxlength="200" required>
                                </label>
                                <label class="form-label">Location
                                    <input class="form-control" name="event_location" value="${this.escapeHtml(event.location || '')}">
                                </label>
                                <label class="form-label">Organizer
                                    <input class="form-control" name="organizer" value="${this.escapeHtml(event.organizer || '')}">
                                </label>
                                <label class="form-label cabecs-form-wide">Description
                                    <textarea class="form-control" name="description" rows="3">${this.escapeHtml(event.description || '')}</textarea>
                                </label>
                            </div>
                        </fieldset>
                        <fieldset class="cabecs-form-section">
                            <legend>Schedule</legend>
                            <div class="cabecs-form-grid">
                                <label class="form-label">Starts *
                                    <input type="datetime-local" class="form-control" name="start_time" value="${startLocal}" required>
                                </label>
                                <label class="form-label">Ends *
                                    <input type="datetime-local" class="form-control" name="end_time" value="${endLocal}" required>
                                </label>
                                <label class="form-label">Status
                                    <select class="form-select" name="status" id="editEventStatus">
                                    <option value="upcoming">Upcoming</option>
                                    <option value="ongoing">Ongoing</option>
                                    <option value="completed">Completed</option>
                                    <option value="active">Active (manual)</option>
                                </select>
                                    <small class="form-text">Changing this adjusts the start and end times.</small>
                                </label>
                                <label class="form-check align-self-end mb-2">
                                    <input class="form-check-input" type="checkbox" name="is_active" ${event.is_active ? 'checked' : ''}>
                                    <span class="form-check-label">Event enabled</span>
                                </label>
                            </div>
                        </fieldset>
                        <fieldset class="cabecs-form-section">
                            <legend>Attendance</legend>
                            <div class="cabecs-form-grid">
                                <label class="form-label">Attendance mode
                                    <select class="form-select" name="attendance_mode">
                                    <option value="staff_scan">Staff scan student QR codes</option>
                                    <option value="event_qr" ${event.attendance_mode === 'event_qr' ? 'selected' : ''}>Students scan the event QR code</option>
                                </select>
                                </label>
                                <label class="form-label" data-event-qr-sign-in hidden>Student sign-in
                                    <select class="form-select" name="require_sign_in">
                                    <option value="true">Require sign-in</option>
                                    <option value="false" ${event.require_sign_in === false ? 'selected' : ''}>Allow attendance without signing in</option>
                                </select>
                                </label>
                            </div>
                        </fieldset>
                        <fieldset class="cabecs-form-section">
                            <legend>Audience</legend>
                            <div class="cabecs-form-grid">
                                <label class="form-label">Department
                                    <select class="form-select" name="target_department">
                                    <option value="">All Departments</option>
                                    <option value="BED" ${String(event.target_department||'')==='BED'?'selected':''}>BED</option>
                                    <option value="CASE" ${String(event.target_department||'')==='CASE'?'selected':''}>CASE</option>
                                    <option value="CABECS" ${String(event.target_department||'')==='CABECS'?'selected':''}>CABECS</option>
                                    <option value="COE" ${String(event.target_department||'')==='COE'?'selected':''}>COE</option>
                                    <option value="CHAP" ${String(event.target_department||'')==='CHAP'?'selected':''}>CHAP</option>
                                </select>
                                </label>
                                <label class="form-label">Year level
                                    <select class="form-select" name="target_year_level">
                                    <option value="">All Year Levels</option>
                                    <option value="1st Year" ${String(event.target_year_level||'')==='1st Year'?'selected':''}>1st Year</option>
                                    <option value="2nd Year" ${String(event.target_year_level||'')==='2nd Year'?'selected':''}>2nd Year</option>
                                    <option value="3rd Year" ${String(event.target_year_level||'')==='3rd Year'?'selected':''}>3rd Year</option>
                                    <option value="4th Year" ${String(event.target_year_level||'')==='4th Year'?'selected':''}>4th Year</option>
                                    <option value="5th Year" ${String(event.target_year_level||'')==='5th Year'?'selected':''}>5th Year</option>
                                    <option value="Graduate" ${String(event.target_year_level||'')==='Graduate'?'selected':''}>Graduate</option>
                                </select>
                                </label>
                                <label class="form-label cabecs-form-wide">Course
                                    <select class="form-select" name="target_course">
                                    <option value="">All Courses</option>
                                    <option value="BSA" ${String(event.target_course||'')==='BSA'?'selected':''}>BSA - Bachelor of Science in Accountancy</option>
                                    <option value="BSAIS" ${String(event.target_course||'')==='BSAIS'?'selected':''}>BSAIS - Bachelor of Science in Accounting Information System</option>
                                    <option value="BSBA-MM" ${String(event.target_course||'')==='BSBA-MM'?'selected':''}>BSBA-MM - Bachelor of Science in Business Administration – Marketing Management</option>
                                    <option value="BSIT" ${String(event.target_course||'')==='BSIT'?'selected':''}>BSIT - Bachelor of Science in Information Technology</option>
                                    <option value="BSTMG" ${String(event.target_course||'')==='BSTMG'?'selected':''}>BSTMG - Bachelor of Science in Tourism Management</option>
                                    <option value="BSHM" ${String(event.target_course||'')==='BSHM'?'selected':''}>BSHM - Bachelor of Science in Hospitality Management</option>
                                    <option value="BSPsych" ${String(event.target_course||'')==='BSPsych'?'selected':''}>BSPsych - Bachelor of Science in Psychology</option>
                                    <option value="BEEd" ${String(event.target_course||'')==='BEEd'?'selected':''}>BEEd - Bachelor of Elementary Education (General Education)</option>
                                    <option value="BSEd" ${String(event.target_course||'')==='BSEd'?'selected':''}>BSEd - Bachelor of Secondary Education (English, Math, Filipino)</option>
                                    <option value="BCAEd" ${String(event.target_course||'')==='BCAEd'?'selected':''}>BCAEd - Bachelor of Culture and Arts Education</option>
                                    <option value="BPEd" ${String(event.target_course||'')==='BPEd'?'selected':''}>BPEd - Bachelor of Physical Education</option>
                                    <option value="TCP" ${String(event.target_course||'')==='TCP'?'selected':''}>TCP - Teacher Certificate Program</option>
                                    <option value="BSCE" ${String(event.target_course||'')==='BSCE'?'selected':''}>BSCE - Bachelor of Science in Civil Engineering</option>
                                    <option value="BSCHE" ${String(event.target_course||'')==='BSCHE'?'selected':''}>BSCHE - Bachelor of Science in Chemical Engineering</option>
                                    <option value="BSME" ${String(event.target_course||'')==='BSME'?'selected':''}>BSME - Bachelor of Science in Mechanical Engineering</option>
                                    <option value="BSN" ${String(event.target_course||'')==='BSN'?'selected':''}>BSN - Bachelor of Science in Nursing</option>
                                    <option value="BSMT" ${String(event.target_course||'')==='BSMT'?'selected':''}>BSMT - Bachelor of Science in Medical Technology</option>
                                    <option value="BSP" ${String(event.target_course||'')==='BSP'?'selected':''}>BSP - Bachelor of Science in Pharmacy</option>
                                </select>
                                </label>
                            </div>
                        </fieldset>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="submit" class="btn btn-primary">Update Event</button>
                    </div>
                </form>
            </div>`);

        this.mountOverlay(modal);
        const bootstrapModal = new bootstrap.Modal(modal);
        bootstrapModal.show();

        const form = modal.querySelector('#editEventForm');
        this.bindEventQrSignIn(form);
        // Initialize status value based on current times
        const statusSelect = modal.querySelector('#editEventStatus');
        const currentStatus = this.computeEventStatus(event);
        if (statusSelect) statusSelect.value = currentStatus === 'active' ? 'ongoing' : currentStatus;

        // When status changes, adjust times relative to now (non-destructive for manual override)
        statusSelect?.addEventListener('change', () => {
            const startInput = form.querySelector('input[name="start_time"]');
            const endInput = form.querySelector('input[name="end_time"]');
            const sel = statusSelect.value;
            const now = new Date();
            const fmt = (d) => {
                const yyyy = d.getFullYear();
                const mm = String(d.getMonth() + 1).padStart(2, '0');
                const dd = String(d.getDate()).padStart(2, '0');
                const HH = String(d.getHours()).padStart(2, '0');
                const MM = String(d.getMinutes()).padStart(2, '0');
                return `${yyyy}-${mm}-${dd}T${HH}:${MM}`;
            };
            if (sel === 'upcoming') {
                const start = new Date(now.getTime() + 60 * 60 * 1000);
                const end = new Date(start.getTime() + 60 * 60 * 1000);
                startInput.value = fmt(start);
                endInput.value = fmt(end);
            } else if (sel === 'ongoing' || sel === 'active') {
                const start = new Date(now.getTime() - 15 * 60 * 1000);
                const end = new Date(now.getTime() + 60 * 60 * 1000);
                startInput.value = fmt(start);
                endInput.value = fmt(end);
            } else if (sel === 'completed') {
                const end = new Date(now.getTime() - 30 * 60 * 1000);
                const start = new Date(end.getTime() - 60 * 60 * 1000);
                startInput.value = fmt(start);
                endInput.value = fmt(end);
            }
        });
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (await this.updateEvent(form, event.id)) bootstrapModal.hide();
        });

        modal.addEventListener('hidden.bs.modal', () => {
            modal.remove();
        });
    }

    async updateEvent(form, eventId) {
        const formData = new FormData(form);
        // Convert datetime-local to ISO string acceptable by backend
        const toIso = (value) => {
            if (!value) return '';
            try {
                const d = new Date(value);
                const yyyy = d.getFullYear();
                const mm = String(d.getMonth() + 1).padStart(2, '0');
                const dd = String(d.getDate()).padStart(2, '0');
                const HH = String(d.getHours()).padStart(2, '0');
                const MM = String(d.getMinutes()).padStart(2, '0');
                const SS = String(d.getSeconds()).padStart(2, '0');
                return `${yyyy}-${mm}-${dd} ${HH}:${MM}:${SS}`;
            } catch (_) { return ''; }
        };

        const payload = {
            id: eventId,
            title: formData.get('event_title'),
            description: formData.get('description') || '',
            start_time: toIso(formData.get('start_time')),
            end_time: toIso(formData.get('end_time')),
            location: formData.get('event_location') || '',
            organizer: formData.get('organizer') || '',
            target_department: formData.get('target_department') || '',
            target_course: formData.get('target_course') || '',
            target_year_level: formData.get('target_year_level') || '',
            is_active: formData.get('is_active') ? true : false,
            attendance_mode: formData.get('attendance_mode'),
            require_sign_in: formData.get('require_sign_in') !== 'false',
        };

        try {
            const response = await this.request(`${this.apiBaseUrl}/events/update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (data.success) {
                this.showNotification('Event updated successfully!', 'success');
                await this.loadEvents();
                return true;
            } else {
                throw new Error(data.message || 'Failed to update event');
            }
        } catch (error) {
            console.error('Error updating event:', error);
            this.showNotification('Error updating event: ' + error.message, 'error');
        }
    }

    toLocalInputDateTime(serverDateTime) {
        // serverDateTime like 'YYYY-MM-DD HH:MM:SS' -> 'YYYY-MM-DDTHH:MM'
        if (!serverDateTime) return '';
        try {
            const d = new Date(serverDateTime.replace(' ', 'T'));
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const HH = String(d.getHours()).padStart(2, '0');
            const MM = String(d.getMinutes()).padStart(2, '0');
            return `${yyyy}-${mm}-${dd}T${HH}:${MM}`;
        } catch (_) {
            return '';
        }
    }

    deleteEvent(eventId) {
        if (!confirm('Are you sure you want to delete this event?')) return;
        (async () => {
            try {
                const response = await this.request(`${this.apiBaseUrl}/events/delete`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: eventId })
                });
                const data = await response.json();
                if (data.success) {
                    this.showNotification('Event deleted successfully!', 'success');
                    await this.loadEvents();
                } else {
                    throw new Error(data.message || 'Failed to delete event');
                }
            } catch (error) {
                console.error('Error deleting event:', error);
                this.showNotification('Error deleting event: ' + error.message, 'error');
            }
        })();
    }
}
