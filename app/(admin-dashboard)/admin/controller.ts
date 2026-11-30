// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, cleanMarkup, cleanTableRows, loadChart } from '@/admin-ui/controller';

export default class OverviewController extends AdminController {
    async initialize() {
        const Chart = await loadChart();
        if (!this.lifecycle.signal.aborted) await this.loadDashboard(Chart);
    }

    async loadDashboard(Chart) {
        try {
            // Load dashboard statistics
            await Promise.all([
                this.loadEvents(),
                this.loadUsers(),
                this.loadAttendance()
            ]);

            if (this.lifecycle.signal.aborted) return;
            this.updateRecentActivity();
            this.updateUpcomingEvents();
            await this.updateRecentAttendanceSummary();
            if (this.lifecycle.signal.aborted) return;
            this.updateDashboardBreakdownCharts(Chart);
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('Error loading dashboard:', error);
            this.showNotification('Error loading dashboard data', 'error');
        }
    }

    updateUpcomingEvents() {
        const container = document.getElementById('upcomingEventsList');
        if (!container) return;
        const now = new Date();
        const upcoming = (this.events || [])
            .filter(e => new Date(e.start_time) > now)
            .sort((a,b) => new Date(a.start_time) - new Date(b.start_time))
            .slice(0, 5);
        if (upcoming.length === 0) {
            container.innerHTML = cleanMarkup('<div class="text-muted text-center">No upcoming events</div>');
            return;
        }
        container.innerHTML = cleanMarkup(upcoming.map(e => {
            const restrictionBadges = [];
            if (e.target_department) {
                restrictionBadges.push(`<span class="badge badge-warning badge-sm me-1" title="Department Restricted"><i class="fas fa-building"></i> ${e.target_department}</span>`);
            }
            if (e.target_course) {
                restrictionBadges.push(`<span class="badge badge-danger badge-sm me-1" title="Course Restricted"><i class="fas fa-book"></i> ${e.target_course}</span>`);
            }
            if (e.target_year_level) {
                restrictionBadges.push(`<span class="badge badge-info badge-sm me-1" title="Year Level Restricted"><i class="fas fa-graduation-cap"></i> ${e.target_year_level}</span>`);
            }
            const restrictionHtml = restrictionBadges.length > 0 ? 
                `<div class="mt-1">${restrictionBadges.join('')}</div>` : '';
            return `
            <div class="d-flex align-items-start mb-3">
                <div class="me-3"><i class="fas fa-calendar text-primary"></i></div>
                <div>
                    <div class="fw-semibold">${e.title}</div>
                    <div class="small text-muted">${this.formatDateTime(e.start_time)} <span class="text-muted">to</span> ${this.formatDateTime(e.end_time)}</div>
                    <div class="small">${e.location || 'N/A'}</div>
                    ${restrictionHtml}
                </div>
            </div>
        `;
        }).join(''));
    }

    async updateRecentAttendanceSummary() {
        const container = document.getElementById('recentAttendanceSummary');
        if (!container) return;
        try {
            const qs = 'sort_by=date&limit=5';
            const [ongoingRes, completedRes] = await Promise.all([
                this.request(`${this.apiBaseUrl}/events/admin_analytics?status_filter=active&${qs}`),
                this.request(`${this.apiBaseUrl}/events/admin_analytics?status_filter=completed&${qs}`)
            ]);
            const [ongoingData, completedData] = await Promise.all([ongoingRes.json(), completedRes.json()]);
            if (!ongoingData.success && !completedData.success) {
                throw new Error((ongoingData.message || completedData.message) || 'Failed to load analytics');
            }
            const ongoing = (ongoingData.success ? (ongoingData.events || []) : []);
            const completed = (completedData.success ? (completedData.events || []) : []);

            const renderEvent = (ev, badgeClass, badgeText) => {
                const totalUsers = (this.users || []).length;
                const attended = (ev.present_count || 0) + (ev.late_count || 0);
                const rate = totalUsers > 0 ? Math.round((attended / totalUsers) * 100) : 0;
                return `
                <div class="mb-3">
                    <div class="d-flex justify-content-between align-items-center">
                        <div class="me-2">
                            <div class="fw-semibold">${ev.title} <span class="badge ${badgeClass} ms-1">${badgeText}</span></div>
                            <div class="small text-muted">${this.formatDateTime(ev.start_time)} <span class="text-muted">to</span> ${this.formatDateTime(ev.end_time)}</div>
                        </div>
                        <div class="text-end"><span class="fw-bold">${rate}%</span> <span class="text-muted small">(${attended}/${totalUsers})</span></div>
                    </div>
                    <div class="progress" style="height: 6px;">
                        <div class="progress-bar bg-success" role="progressbar" style="width: ${rate}%" aria-valuenow="${rate}" aria-valuemin="0" aria-valuemax="100"></div>
                    </div>
                </div>`;
            };

            if (ongoing.length === 0 && completed.length === 0) {
                container.innerHTML = cleanMarkup('<div class="text-muted text-center">No ongoing or completed events</div>');
                return;
            }

            let html = '';
            if (ongoing.length > 0) {
                html += '<div class="mb-2 fw-semibold text-success">Ongoing</div>';
                html += ongoing.map(ev => renderEvent(ev, 'bg-success', 'Ongoing')).join('');
            }
            if (completed.length > 0) {
                if (html) html += '<hr class="my-2">';
                html += '<div class="mb-2 fw-semibold text-muted">Completed</div>';
                html += completed.map(ev => renderEvent(ev, 'bg-secondary', 'Completed')).join('');
            }
            container.innerHTML = cleanMarkup(html);
        } catch (err) {
            if (this.lifecycle.signal.aborted) return;
            console.error('Failed to load recent attendance summary', err);
            container.innerHTML = cleanMarkup('<div class="text-danger text-center">Failed to load</div>');
        }
    }

    updateDashboardBreakdownCharts(Chart) {
        const deptCtx = document.getElementById('deptBreakdownChartDashboard');
        const yearCtx = document.getElementById('yearBreakdownChartDashboard');
        if (!deptCtx && !yearCtx) return;
        // Build breakdowns from recent attendance list by joining user info
        const attended = (this.attendance || []).filter(a => a.status && a.status !== 'absent');
        const departmentCounts = {};
        const yearCounts = {};
        attended.forEach(a => {
            const user = this.users.find(u => String(u.id) === String(a.studentId));
            const dept = (a.department || (user ? user.department : '')) || 'Unknown';
            const year = (a.yearLevel || (user ? user.year_level : '')) || 'Unknown';
            departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
            yearCounts[year] = (yearCounts[year] || 0) + 1;
        });
        const deptLabels = Object.keys(departmentCounts).sort();
        const deptValues = deptLabels.map(k => departmentCounts[k]);
        const deptColorMap = {
            'BED': '#e74a3b',
            'CASE': '#1cc88a',
            'CABECS': '#f6c23e',
            'COE': '#ff8c00',
            'CHAP': '#ff6ea8'
        };
        const deptColors = deptLabels.map(l => deptColorMap[l] || '#4e73df');
        const yearLabels = Object.keys(yearCounts).sort();
        const yearValues = yearLabels.map(k => yearCounts[k]);
        if (deptCtx) {
            if (this.charts.deptBreakdownDashboard) this.charts.deptBreakdownDashboard.destroy();
            this.charts.deptBreakdownDashboard = new Chart(deptCtx, {
                type: 'bar',
                data: { labels: deptLabels, datasets: [{ label: 'Attended', data: deptValues, backgroundColor: deptColors }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
            });
        }
        if (yearCtx) {
            if (this.charts.yearBreakdownDashboard) this.charts.yearBreakdownDashboard.destroy();
            this.charts.yearBreakdownDashboard = new Chart(yearCtx, {
                type: 'bar',
                data: { labels: yearLabels, datasets: [{ label: 'Attended', data: yearValues, backgroundColor: '#1cc88a' }] },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
            });
        }
    }

    updateRecentActivity() {
        const container = document.getElementById('recentActivity');
        const records = this.attendance.slice(0, 5);
        container.innerHTML = cleanTableRows(records.length ? records.map(record => {
            const status = ['present', 'late', 'absent', 'left_early'].includes(record.status) ? record.status : '';
            return '<tr><td><code>' + this.escapeHtml(record.studentNumber || record.studentId) +
                '</code></td><td>' + this.escapeHtml(record.studentName || '?') +
                '</td><td><span class="cabecs-department">' + this.escapeHtml(record.department || 'Unassigned') +
                '</span></td><td>' + this.escapeHtml(record.eventTitle || '?') +
                '</td><td><span class="badge badge-' + this.getStatusBadgeClass(status) + '">' +
                (status ? status.replace('_', ' ') : '?') + '</span></td></tr>';
        }).join('') : '<tr><td colspan="5">No attendance has been recorded.</td></tr>');
    }
}
