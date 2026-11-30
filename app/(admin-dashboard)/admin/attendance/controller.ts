// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, bootstrap, cleanMarkup, cleanTableRows } from '@/admin-ui/controller';
import { attendanceStudentKey } from '@/lib/client';

export default class AttendanceController extends AdminController {
    async initialize() {
        this.bindFilters();
        this.onActions({
            viewAttendanceDetails: id => this.viewAttendanceDetails(id),
            editAttendance: id => this.editAttendance(id),
            clearAttendanceFilters: id => this.clearAttendanceFilters(id),
        });
        // Export buttons
        this.listen(document.getElementById('exportAttendance'), 'click', () => {
            this.exportAttendanceData();
        });
        // Event filter
        this.listen(document.getElementById('eventFilter'), 'change', (e) => {
            this.filterAttendanceByEvent(e.target.value);
        });

        // Attendance filters
        this.listen(document.getElementById('attendanceStatusFilter'), 'change', (e) => {
            this.attendanceFilters = this.attendanceFilters || {};
            this.attendanceFilters.status = e.target.value || '';
            this.applyAttendanceFilters();
        });
        this.listen(document.getElementById('attendanceFromDate'), 'change', (e) => {
            this.attendanceFilters = this.attendanceFilters || {};
            this.attendanceFilters.fromDate = e.target.value || '';
            this.applyAttendanceFilters();
        });
        this.listen(document.getElementById('attendanceToDate'), 'change', (e) => {
            this.attendanceFilters = this.attendanceFilters || {};
            this.attendanceFilters.toDate = e.target.value || '';
            this.applyAttendanceFilters();
        });
        this.listen(document.getElementById('attendanceSearchInput'), 'change', (e) => {
            this.attendanceFilters = this.attendanceFilters || {};
            this.attendanceFilters.studentId = e.target.value;
            this.applyAttendanceFilters();
        });
        this.listen(document.getElementById('attendanceSortBy'), 'change', (e) => {
            this.attendanceFilters = this.attendanceFilters || {};
            this.attendanceFilters.sort = e.target.value || 'latest';
            this.applyAttendanceFilters();
        });
        await Promise.all([this.loadEvents(), this.loadAttendance()]);
    }

    async loadEvents() {
        await super.loadEvents();
        if (!this.lifecycle.signal.aborted) this.updateEventFilter();
    }

    async loadAttendance() {
        await super.loadAttendance();
        if (this.lifecycle.signal.aborted) return;
        this.populateAttendanceFilterOptions();
        this.applyAttendanceFilters();
    }

    updateAttendanceTable() {
        const tbody = document.getElementById('attendanceTableBody');
        if (!tbody) return;
        const list = (this.filteredAttendance && Array.isArray(this.filteredAttendance)) ? this.filteredAttendance : this.attendance;
        if (!list || list.length === 0) {
            tbody.innerHTML = cleanTableRows('<tr><td colspan="6" class="text-center text-muted">No attendance records found</td></tr>');
            return;
        }

        tbody.innerHTML = cleanTableRows(list.map(record => {
            const user = this.users.find(u => u.id === record.studentId); // Backend uses 'studentId'
            const event = this.events.find(e => e.id === record.eventId); // Backend uses 'eventId'
            
            return `
                <tr>
                    <td>${this.escapeHtml(record.studentName || (user ? user.name : 'Unknown User'))}</td>
                    <td>${event ? event.title : 'Unknown Event'}</td>
                    <td>${record.checkInTime ? this.formatDateTime(record.checkInTime) : 'Not checked in'}</td>
                    <td>${record.checkOutTime ? this.formatDateTime(record.checkOutTime) : 'Not checked out'}</td>
                    <td>
                        <span class="badge badge-${this.getStatusBadgeClass(record.status)}">
                            ${record.status}
                        </span>
                    </td>
                    <td>
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-outline-primary" data-admin-action="viewAttendanceDetails" data-admin-id="${record.id}">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn btn-outline-warning" data-admin-action="editAttendance" data-admin-id="${record.id}">
                                <i class="fas fa-edit"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join(''));
    }

    updateEventFilter() {
        const select = document.getElementById('eventFilter');
        if (!select) return;
        select.innerHTML = cleanMarkup('<option value="">All Events</option>');
        
        this.events.forEach(event => {
            const option = document.createElement('option');
            option.value = event.id;
            option.textContent = event.title;
            select.appendChild(option);
        });
    }

    populateAttendanceFilterOptions() {
        if (!document.getElementById('attendanceSearchInput')) return;
        const students = new Map(this.attendance.map(record => [
            attendanceStudentKey(record), record.studentName + ' · ' + (record.studentNumber || record.studentId),
        ]));
        this.attendanceFilters ??= {};
        this.attendanceFilters.studentId = this.populateFilter('attendanceSearchInput', 'All students',
            [...students].sort((a, b) => a[1].localeCompare(b[1])));
        this.populateDateFilters('attendance',
            this.attendance.map(record => record.checkInTime?.slice(0, 10)), this.attendanceFilters);
    }

    filterAttendanceByEvent(eventId) {
        this.attendanceFilters = this.attendanceFilters || {};
        this.attendanceFilters.eventId = eventId || '';
        this.applyAttendanceFilters();
    }

    exportAttendanceData() {
        const csvContent = this.convertToCSV(this.attendance);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'attendance_data.csv';
        link.click();
    }

    applyAttendanceFilters() {
        const filters = this.attendanceFilters || {};
        const status = (filters.status || '').toLowerCase();
        const eventId = filters.eventId ? String(filters.eventId) : '';
        const { fromDate, toDate, studentId } = filters;

        let list = (this.attendance || []).filter(rec => {
            if (status && String(rec.status || '').toLowerCase() !== status) return false;
            if (eventId && String(rec.eventId) !== eventId) return false;
            if (studentId && attendanceStudentKey(rec) !== studentId) return false;
            const day = rec.checkInTime?.slice(0, 10);
            if (fromDate && (!day || day < fromDate)) return false;
            if (toDate && (!day || day > toDate)) return false;
            return true;
        });

        // Sorting
        const sort = filters.sort || 'latest';
        const getUserName = (rec) => {
            const user = this.users.find(u => String(u.id) === String(rec.studentId));
            return (rec.studentName || (user ? user.name : '') || '').toLowerCase();
        };
        const getEventTitle = (rec) => {
            const ev = this.events.find(e => String(e.id) === String(rec.eventId));
            return (ev ? ev.title : '') || '';
        };
        const statusOrder = { present: 0, late: 1, absent: 2 };
        list = list.slice();
        switch (sort) {
            case 'oldest':
                list.sort((a, b) => new Date(a.checkInTime || 0) - new Date(b.checkInTime || 0));
                break;
            case 'name_asc':
                list.sort((a, b) => getUserName(a).localeCompare(getUserName(b)));
                break;
            case 'name_desc':
                list.sort((a, b) => getUserName(b).localeCompare(getUserName(a)));
                break;
            case 'event_asc':
                list.sort((a, b) => getEventTitle(a).toLowerCase().localeCompare(getEventTitle(b).toLowerCase()));
                break;
            case 'event_desc':
                list.sort((a, b) => getEventTitle(b).toLowerCase().localeCompare(getEventTitle(a).toLowerCase()));
                break;
            case 'status':
                list.sort((a, b) => (statusOrder[String(a.status || '').toLowerCase()] ?? 99) - (statusOrder[String(b.status || '').toLowerCase()] ?? 99));
                break;
            case 'latest':
            default:
                list.sort((a, b) => new Date(b.checkInTime || 0) - new Date(a.checkInTime || 0));
                break;
        }

        this.filteredAttendance = list;
        this.updateAttendanceTable();
    }

    clearAttendanceFilters() {
        this.attendanceFilters = { status: '', eventId: '', fromDate: '', toDate: '', studentId: '', sort: 'latest' };
        const ids = ['attendanceStatusFilter', 'attendanceFromDate', 'attendanceToDate', 'attendanceSearchInput', 'eventFilter', 'attendanceSortBy'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (!el) return;
            if (el.tagName === 'SELECT') el.value = '';
            if (el.tagName === 'INPUT') el.value = '';
        });
        const sortEl = document.getElementById('attendanceSortBy');
        if (sortEl) sortEl.value = 'latest';
        this.filteredAttendance = null;
        this.applyAttendanceFilters();
    }

    viewAttendanceDetails(attendanceId) {
        this.openAttendanceRecord(attendanceId, false);
    }

    editAttendance(attendanceId) {
        this.openAttendanceRecord(attendanceId, true);
    }

    openAttendanceRecord(id, editing) {
        const record = (this.filteredAttendance || this.attendance).find(item => String(item.id) === String(id));
        if (!record) return this.showNotification('Attendance record not found.', 'warning');
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.tabIndex = -1;
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog"><div class="modal-content">
                <div class="modal-header"><h5 class="modal-title">${editing ? 'Edit attendance' : 'Attendance details'}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div>
                <form>
                    <div class="modal-body">
                        <p><strong>${this.escapeHtml(record.studentName || '')}</strong> · ${this.escapeHtml(record.eventTitle || '')}</p>
                        <p>Check in: ${this.formatDateTime(record.checkInTime)}<br>Check out: ${this.formatDateTime(record.checkOutTime)}</p>
                        <label class="form-label w-100">Status
                            <select class="form-select" name="status" ${editing ? '' : 'disabled'}>
                                ${['present', 'late', 'absent', 'left_early'].map(status =>
                                    `<option value="${status}" ${record.status === status ? 'selected' : ''}>${status.replace('_', ' ')}</option>`).join('')}
                            </select>
                        </label>
                        <label class="form-label w-100">Notes
                            <textarea class="form-control" name="notes" ${editing ? '' : 'readonly'}>${this.escapeHtml(record.notes || '')}</textarea>
                        </label>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                        ${editing ? '<button type="submit" class="btn btn-primary">Save changes</button>' : ''}
                    </div>
                </form>
            </div></div>`);
        this.mountOverlay(modal);
        const instance = new bootstrap.Modal(modal);
        modal.addEventListener('hidden.bs.modal', () => { instance.dispose(); modal.remove(); }, { once: true });
        modal.querySelector('form').addEventListener('submit', async event => {
            event.preventDefault();
            const button = event.submitter;
            if (!editing || button?.disabled) return;
            if (button) button.disabled = true;
            try {
                const response = await this.request('/api/attendance/update', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...Object.fromEntries(new FormData(event.currentTarget)), id }),
                });
                const result = await response.json();
                if (!response.ok) throw new Error(result.message);
                instance.hide();
                await this.loadAttendance();
                this.showNotification('Attendance updated.', 'success');
            } catch (error) {
                this.showNotification(error.message || 'Unable to update attendance.', 'danger');
            } finally {
                if (button) button.disabled = false;
            }
        });
        instance.show();
    }
}
