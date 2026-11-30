// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, cleanTableRows, loadChart } from '@/admin-ui/controller';

export default class ReportsController extends AdminController {
    async initialize() {
        this.bindFilters();
        this.onActions({
            exportEventReport: id => this.exportEventReport(id),
            exportEventsAnalytics: id => this.exportEventsAnalytics(id),
            clearEventFilters: () => this.clearAnalyticsFilters(),
        });
        // Events analytics filters
        this.listen(document.getElementById('eventDateFilter'), 'change', () => {
            this.loadEventsAnalytics();
        });
        this.listen(document.getElementById('eventStatusFilter'), 'change', () => {
            this.loadEventsAnalytics();
        });
        this.listen(document.getElementById('eventSortBy'), 'change', () => {
            this.loadEventsAnalytics();
        });
        // Column visibility toggles (reports analytics)
        this.listen(document.getElementById('togglePresentColumn'), 'change', (e) => {
            this.setAnalyticsColumnVisibility('present', e.target.checked);
        });
        this.listen(document.getElementById('toggleLateColumn'), 'change', (e) => {
            this.setAnalyticsColumnVisibility('late', e.target.checked);
        });
        this.listen(document.getElementById('toggleAbsentColumn'), 'change', (e) => {
            this.setAnalyticsColumnVisibility('absent', e.target.checked);
        });
        // Report generation
        this.listen(document.getElementById('generateEventReport'), 'click', () => {
            this.generateEventReport();
        });

        this.listen(document.getElementById('generateUserReport'), 'click', () => {
            this.generateUserReport();
        });

        this.listen(document.getElementById('generateAttendanceReport'), 'click', () => {
            this.generateAttendanceReport();
        });
        const Chart = await loadChart();
        if (this.lifecycle.signal.aborted) return;
        this.setupCharts(Chart);
        this.loadReports();
    }

    updateOverviewCharts() {
        const campusMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' });
        const [year, month] = campusMonth.format(new Date()).split('-').map(Number);
        const keys = Array.from({ length: 6 }, (_, index) =>
            new Date(Date.UTC(year, month - 6 + index, 1)).toISOString().slice(0, 7));
        const shortMonth = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
        const labels = keys.map(key => shortMonth.format(new Date(key + '-01T00:00:00Z')));
        const byMonth = (rows, field) => keys.map(key => rows.filter(row => row[field]?.startsWith(key)).length);
        const update = (chart, data, nextLabels = chart?.data.labels) => {
            if (!chart) return;
            chart.data.labels = nextLabels;
            chart.data.datasets[0].data = data;
            chart.update();
        };
        update(this.charts.monthlyTrends, byMonth(this.events, 'start_time'), labels);
        update(this.charts.eventAttendance, ['present', 'late', 'absent', 'left_early'].map(status =>
            this.attendance.filter(record => record.status === status).length));
    }

    setupCharts(Chart) {
        // Event Attendance Chart
        const eventAttendanceCtx = document.getElementById('eventAttendanceChart');
        if (eventAttendanceCtx) {
            this.charts.eventAttendance = new Chart(eventAttendanceCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Present', 'Late', 'Absent', 'Left early'],
                    datasets: [{
                        data: [0, 0, 0, 0],
                        backgroundColor: ['#1cc88a', '#f6c23e', '#e74a3b', '#36b9cc']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }

        // Monthly Trends Chart
        const monthlyTrendsCtx = document.getElementById('monthlyTrendsChart');
        if (monthlyTrendsCtx) {
            this.charts.monthlyTrends = new Chart(monthlyTrendsCtx, {
                type: 'bar',
                data: {
                    labels: [],
                    datasets: [{
                        label: 'Events',
                        data: [],
                        backgroundColor: '#36b9cc'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            display: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }
    }

    generateEventReport() {
        this.showNotification('Event report generation started...', 'info');
        // Implementation for PDF generation would go here
    }

    generateUserReport() {
        this.showNotification('User report generation started...', 'info');
        // Implementation for Excel generation would go here
    }

    generateAttendanceReport() {
        this.showNotification('Attendance report generation started...', 'info');
        // Implementation for CSV generation would go here
    }

    loadReports() {
        Promise.all([this.loadEvents(), this.loadAttendance()]).then(() => {
            if (!this.lifecycle.signal.aborted) this.updateOverviewCharts();
        });
        // Update charts with real data
        if (this.charts.eventAttendance) {
            const presentCount = this.attendance.filter(a => a.status === 'present').length;
            const lateCount = this.attendance.filter(a => a.status === 'late').length;
            const absentCount = this.attendance.filter(a => a.status === 'absent').length;
            
            this.charts.eventAttendance.data.datasets[0].data = [presentCount, lateCount, absentCount];
            this.charts.eventAttendance.update();
        }
        
        // Load events analytics
        this.loadEventsAnalytics();

        // Apply saved column visibility
        this.applySavedAnalyticsColumnVisibility();
    }

    async loadEventsAnalytics() {
        try {
            const dateFilter = document.getElementById('eventDateFilter')?.value || 'all';
            const statusFilter = document.getElementById('eventStatusFilter')?.value || 'all';
            const sortBy = document.getElementById('eventSortBy')?.value || 'date';
            
            const url = `${this.apiBaseUrl}/events/admin_analytics?date_filter=${encodeURIComponent(dateFilter)}&status_filter=${encodeURIComponent(statusFilter)}&sort_by=${encodeURIComponent(sortBy)}`;
            console.log('🔍 Loading events analytics from:', url);
            
            const response = await this.request(url);
            console.log('📡 Response status:', response.status);
            console.log('📡 Response headers:', response.headers);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            console.log('📋 Response data:', data);
            
            if (data.success) {
                console.log('✅ Events analytics loaded successfully, events count:', data.events?.length || 0);
                this.updateEventsAnalyticsTable(data.events);
                this.updateEventsAnalyticsCharts(data);
            } else {
                throw new Error(data.message || 'Failed to load events analytics');
            }
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('❌ Error loading events analytics:', error);
            this.showNotification('Error loading events analytics: ' + error.message, 'error');
        }
    }

    updateEventsAnalyticsTable(events) {
        console.log('🎯 Updating events analytics table with events:', events);
        
        const tbody = document.getElementById('eventsAnalyticsTableBody');
        if (!tbody) {
            console.error('❌ Events analytics table body not found');
            return;
        }
        
        if (!events || events.length === 0) {
            console.log('📭 No events to display');
            tbody.innerHTML = cleanTableRows('<tr><td colspan="10" class="text-center text-muted">No events found with the selected filters</td></tr>');
            return;
        }

        tbody.innerHTML = cleanTableRows(events.map(event => {
            // Build restriction badges
            const restrictionBadges = [];
            if (event.target_department) {
                restrictionBadges.push(`<span class="badge badge-warning badge-sm me-1" title="Department Restricted"><i class="fas fa-building"></i> ${event.target_department}</span>`);
            }
            if (event.target_course) {
                restrictionBadges.push(`<span class="badge badge-danger badge-sm me-1" title="Course Restricted"><i class="fas fa-book"></i> ${event.target_course}</span>`);
            }
            if (event.target_year_level) {
                restrictionBadges.push(`<span class="badge badge-info badge-sm me-1" title="Year Level Restricted"><i class="fas fa-graduation-cap"></i> ${event.target_year_level}</span>`);
            }
            const restrictionHtml = restrictionBadges.length > 0 ? 
                `<div class="mt-1">${restrictionBadges.join('')}</div>` : '';
            return `
            <tr>
                <td>
                    <strong>${event.title}</strong>
                    ${event.description ? `<br><small class="text-muted">${event.description}</small>` : ''}
                    ${restrictionHtml}
                </td>
                <td>
                    <div>${this.formatDateTime(event.start_time)}</div>
                    <small class="text-muted">to ${this.formatDateTime(event.end_time)}</small>
                </td>
                <td>${event.location || 'N/A'}</td>
                <td>
                    <span class="badge ${this.getEventStatusBadgeClass(event.status)}">
                        ${event.status.charAt(0).toUpperCase() + event.status.slice(1)}
                    </span>
                </td>
                <td>
                    <span class="badge bg-primary">${event.total_attendees}</span>
                </td>
                <td class="col-present">
                    <span class="badge bg-success">${event.present_count}</span>
                </td>
                <td class="col-late">
                    <span class="badge bg-warning">${event.late_count}</span>
                </td>
                <td class="col-absent">
                    <span class="badge bg-danger">${event.absent_count}</span>
                </td>
                <td>
                    <div class="progress" style="height: 20px;">
                        <div class="progress-bar ${this.getAttendanceRateColor(event.attendance_rate)}" 
                             role="progressbar" 
                             style="width: ${event.attendance_rate}%"
                             aria-valuenow="${event.attendance_rate}" 
                             aria-valuemin="0" 
                             aria-valuemax="100">
                            ${event.attendance_rate}%
                        </div>
                    </div>
                </td>
                <td class="event-actions-column event-actions-cell">
                    <div class="event-actions" role="group" aria-label="Report actions">
                        <button type="button" class="btn event-action" data-admin-action="showEventDetails" data-admin-id="${event.id}"
                            aria-label="View event details" title="View event details">
                            <i class="fas fa-eye" aria-hidden="true"></i>
                        </button>
                        <button type="button" class="btn event-action" data-admin-action="editEvent" data-admin-id="${event.id}"
                            aria-label="Edit event" title="Edit event">
                            <i class="fas fa-pen" aria-hidden="true"></i>
                        </button>
                        <button type="button" class="btn event-action" data-admin-action="exportEventReport" data-admin-id="${event.id}"
                            aria-label="Export event report" title="Export event report">
                            <i class="fas fa-download" aria-hidden="true"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
        }).join(''));

        // Apply column visibility after table render
        this.applySavedAnalyticsColumnVisibility();
    }

    setAnalyticsColumnVisibility(columnKey, isVisible) {
        try {
            const table = document.getElementById('eventsAnalyticsTable');
            if (!table) return;

            const classMap = {
                present: 'col-present',
                late: 'col-late',
                absent: 'col-absent'
            };
            const cls = classMap[columnKey];
            if (!cls) return;

            // Toggle header cells
            table.querySelectorAll(`thead .${cls}`).forEach(th => {
                th.style.display = isVisible ? '' : 'none';
            });
            // Toggle body cells
            table.querySelectorAll(`tbody .${cls}`).forEach(td => {
                td.style.display = isVisible ? '' : 'none';
            });

            // Persist preference
            const prefs = this.getAnalyticsColumnPrefs();
            prefs[columnKey] = !!isVisible;
            localStorage.setItem('analyticsColumnPrefs', JSON.stringify(prefs));
        } catch (err) {
            console.error('Failed to toggle column visibility', err);
        }
    }

    getAnalyticsColumnPrefs() {
        try {
            const raw = localStorage.getItem('analyticsColumnPrefs');
            const parsed = raw ? JSON.parse(raw) : null;
            return parsed || { present: true, late: true, absent: true };
        } catch (e) {
            return { present: true, late: true, absent: true };
        }
    }

    applySavedAnalyticsColumnVisibility() {
        const prefs = this.getAnalyticsColumnPrefs();
        // Sync checkboxes if present
        const presentCb = document.getElementById('togglePresentColumn');
        const lateCb = document.getElementById('toggleLateColumn');
        const absentCb = document.getElementById('toggleAbsentColumn');
        if (presentCb) presentCb.checked = !!prefs.present;
        if (lateCb) lateCb.checked = !!prefs.late;
        if (absentCb) absentCb.checked = !!prefs.absent;

        this.setAnalyticsColumnVisibility('present', !!prefs.present);
        this.setAnalyticsColumnVisibility('late', !!prefs.late);
        this.setAnalyticsColumnVisibility('absent', !!prefs.absent);
    }

    updateEventsAnalyticsCharts(data) {
        // Update charts with real analytics data
        if (this.charts.eventAttendance && data.events.length > 0) {
            const totalPresent = data.attendance_stats.total_present;
            const totalLate = data.attendance_stats.total_late;
            const totalAbsent = data.attendance_stats.total_absent;
            
            this.charts.eventAttendance.data.datasets[0].data = [totalPresent, totalLate, totalAbsent];
            this.charts.eventAttendance.update();
        }

        // Update monthly trends chart with event data
        if (this.charts.monthlyTrends) {
            const monthlyEventCounts = this.calculateMonthlyEventCounts(data.events);
            this.charts.monthlyTrends.data.datasets[0].data = monthlyEventCounts;
            this.charts.monthlyTrends.update();
        }

        // Update summary statistics
        this.updateEventsAnalyticsSummary(data);
    }

    updateEventsAnalyticsSummary(data) {
        // Update summary cards
        const totalEvents = document.getElementById('totalEventsAnalytics');
        const activeEvents = document.getElementById('activeEventsAnalytics');
        const totalAttendees = document.getElementById('totalAttendeesAnalytics');
        const avgAttendanceRate = document.getElementById('avgAttendanceRateAnalytics');

        if (totalEvents) totalEvents.textContent = data.summary.total_events;
        if (activeEvents) activeEvents.textContent = data.summary.active_events;
        if (totalAttendees) totalAttendees.textContent = data.attendance_stats.total_records;

        // Calculate average attendance rate
        if (avgAttendanceRate && data.events.length > 0) {
            const totalRate = data.events.reduce((sum, event) => sum + event.attendance_rate, 0);
            const averageRate = Math.round(totalRate / data.events.length);
            avgAttendanceRate.textContent = averageRate + '%';
        }
    }

    calculateMonthlyEventCounts(events) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const currentYear = new Date().getFullYear();
        const monthlyCounts = new Array(12).fill(0);
        
        events.forEach(event => {
            const eventDate = new Date(event.start_time);
            if (eventDate.getFullYear() === currentYear) {
                monthlyCounts[eventDate.getMonth()]++;
            }
        });
        
        return monthlyCounts;
    }

    getEventStatusBadgeClass(status) {
        switch(status) {
            case 'active': return 'bg-success';
            case 'completed': return 'bg-secondary';
            case 'upcoming': return 'bg-info';
            default: return 'bg-secondary';
        }
    }

    getAttendanceRateColor(rate) {
        if (rate >= 80) return 'bg-success';
        if (rate >= 60) return 'bg-warning';
        return 'bg-danger';
    }

    clearAnalyticsFilters() {
        const dateFilter = document.getElementById('eventDateFilter');
        const statusFilter = document.getElementById('eventStatusFilter');
        const sortBy = document.getElementById('eventSortBy');
        
        if (dateFilter) dateFilter.value = 'all';
        if (statusFilter) statusFilter.value = 'all';
        if (sortBy) sortBy.value = 'date';
        
        this.loadEventsAnalytics();
    }

    exportEventReport(eventId) {
        this.showNotification('Event report export functionality coming soon...', 'info');
        // Implementation for exporting individual event reports would go here
    }

    exportEventsAnalytics() {
        try {
            const table = document.getElementById('eventsAnalyticsTable');
            if (!table) {
                this.showNotification('Events analytics table not found', 'error');
                return;
            }

            const rows = table.querySelectorAll('tbody tr');
            if (rows.length === 0) {
                this.showNotification('No data to export', 'warning');
                return;
            }

            // Get current filter values
            const dateFilter = document.getElementById('eventDateFilter')?.value || 'all';
            const statusFilter = document.getElementById('eventStatusFilter')?.value || 'all';
            const sortBy = document.getElementById('eventSortBy')?.value || 'date';

            // Column visibility prefs
            const prefs = this.getAnalyticsColumnPrefs();

            // Create CSV content
            const headers = [
                'Event Title', 'Description', 'Start Time', 'End Time', 'Location', 'Status',
                'Total Attendees'
            ];
            if (prefs.present) headers.push('Present');
            if (prefs.late) headers.push('Late');
            if (prefs.absent) headers.push('Absent');
            headers.push('Left Early');
            headers.push('Attendance Rate (%)');

            const csvRows = [headers.join(',')];

            rows.forEach(row => {
                const titleCell = row.querySelector('td:nth-child(1)');
                const dateCell = row.querySelector('td:nth-child(2)');
                const locationCell = row.querySelector('td:nth-child(3)');
                const statusCell = row.querySelector('td:nth-child(4)');
                const totalCell = row.querySelector('td:nth-child(5)');
                const presentCell = row.querySelector('td.col-present');
                const lateCell = row.querySelector('td.col-late');
                const absentCell = row.querySelector('td.col-absent');
                const rateBar = row.querySelector('.progress-bar');

                const rowData = [
                    this.cleanCSVValue((titleCell?.childNodes[0]?.textContent || titleCell?.textContent || '').trim()),
                    this.cleanCSVValue(titleCell?.querySelector('small')?.textContent || ''),
                    this.cleanCSVValue((dateCell?.childNodes[0]?.textContent || dateCell?.textContent || '').trim()),
                    this.cleanCSVValue(dateCell?.querySelector('small')?.textContent?.replace(/^to\s*/i, '') || ''),
                    this.cleanCSVValue(locationCell?.textContent?.trim() || ''),
                    this.cleanCSVValue(statusCell?.textContent?.trim() || ''),
                    this.cleanCSVValue(totalCell?.textContent?.trim() || '')
                ];
                if (prefs.present) rowData.push(this.cleanCSVValue(presentCell?.textContent?.trim() || ''));
                if (prefs.late) rowData.push(this.cleanCSVValue(lateCell?.textContent?.trim() || ''));
                if (prefs.absent) rowData.push(this.cleanCSVValue(absentCell?.textContent?.trim() || ''));
                rowData.push('0'); // Left early not displayed in table yet
                rowData.push(this.cleanCSVValue(rateBar?.textContent?.trim()?.replace('%','') || ''));

                csvRows.push(rowData.join(','));
            });

            const csvContent = csvRows.join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            
            // Create filename with current date and filters
            const now = new Date();
            const dateStr = now.toISOString().split('T')[0];
            const filename = `events_analytics_${dateStr}_${dateFilter}_${statusFilter}.csv`;
            link.download = filename;
            
            link.click();
            this.showNotification('Events analytics data exported successfully!', 'success');
        } catch (error) {
            console.error('Error exporting events analytics:', error);
            this.showNotification('Error exporting data: ' + error.message, 'error');
        }
    }

    cleanCSVValue(value) {
        if (!value) return '';
        // Remove HTML tags and clean the value for CSV
        const cleanValue = value.replace(/<[^>]*>/g, '').trim();
        // Escape quotes and wrap in quotes if contains comma or newline
        if (cleanValue.includes(',') || cleanValue.includes('\n') || cleanValue.includes('"')) {
            return '"' + cleanValue.replace(/"/g, '""') + '"';
        }
        return cleanValue;
    }
}
