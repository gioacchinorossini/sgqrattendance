import DOMPurify from 'dompurify';
import * as bootstrap from 'bootstrap';
import type { Chart } from 'chart.js';

export { bootstrap };

export async function loadChart() {
    return (await import('chart.js/auto')).default;
}

export function cleanMarkup(value: string) {
    return DOMPurify.sanitize(value, { SANITIZE_DOM: true });
}

export function cleanTableRows(value: string) {
    const template = document.createElement('template');
    template.innerHTML = cleanMarkup('<table><tbody>' + value + '</tbody></table>');
    return template.content.querySelector('tbody')?.innerHTML ?? '';
}

type RecordAction = (id: string | undefined, button: HTMLElement) => unknown;

export abstract class AdminController {
    readonly apiBaseUrl = '/api';
    readonly lifecycle = new AbortController();
    private readonly timers = new Set<number>();
    private readonly overlays = new Set<HTMLElement>();
    private readonly modals = new Set<HTMLElement>();
    private modalBodyStyle?: { overflow: string; paddingRight: string };

    protected events: Record<string, unknown>[] = [];
    protected users: Record<string, unknown>[] = [];
    protected attendance: Record<string, unknown>[] = [];
    protected readonly charts: Record<string, Chart> = {};

    abstract initialize(): Promise<void>;

    start() {
        this.trackModals();
        const main = document.getElementById('content');
        if (main) main.scrollTop = 0;
        void this.initialize().catch(error => {
            if (this.lifecycle.signal.aborted) return;
            console.error('Error initializing the admin section:', error);
            this.showNotification('This section could not load. Try refreshing the page.', 'danger');
        });
    }

    protected onDispose() {}

    protected onActions(actions: Record<string, RecordAction>) {
        this.listen(document, 'click', event => {
            if (!(event.target instanceof Element)) return;
            const button = event.target.closest<HTMLElement>('[data-admin-action]');
            const action = button?.dataset.adminAction;
            const id = button?.dataset.adminId;
            if (!button || !action || !Object.hasOwn(actions, action)) return;
            if (id !== undefined && !/^\d+$/.test(id)) return;
            actions[action](id, button);
            const details = button.closest('.cabecs-filters')?.querySelector('.cabecs-more-filters');
            if (details && action.startsWith('clear')) this.syncAdvancedFilters(details);
        });
    }

    protected bindFilters() {
        document.querySelectorAll('.cabecs-more-filters').forEach(details => {
            this.listen(details, 'change', () => this.syncAdvancedFilters(details));
            this.listen(details, 'toggle', () => this.syncAdvancedFilters(details));
        });
    }

    protected async loadEvents() {
        this.events = await this.loadRows('events', 'events/list', 'events') ?? this.events;
    }

    protected async loadUsers() {
        this.users = await this.loadRows('users', 'users/admin_list', 'users') ?? this.users;
    }

    protected async loadAttendance() {
        this.attendance = await this.loadRows('attendance', 'attendance/list_recent', 'attendances') ?? this.attendance;
    }

    private async loadRows(label: string, endpoint: string, key: string) {
        try {
            const response = await this.request(this.apiBaseUrl + '/' + endpoint);
            const data = await response.json();
            if (!data.success) throw new Error(data.message || 'Failed to load ' + label);
            return data[key] as Record<string, unknown>[];
        } catch (error) {
            if (!this.lifecycle.signal.aborted) {
                console.error('Error loading ' + label, error);
                this.showNotification('Error loading ' + label, 'error');
            }
        }
    }

    listen(target: EventTarget | null, type: string, handler: EventListener) {
        target?.addEventListener(type, handler, { signal: this.lifecycle.signal });
    }

    request(url: string, options: RequestInit = {}) {
        const signal = options.signal ? AbortSignal.any([this.lifecycle.signal, options.signal]) : this.lifecycle.signal;
        return window.fetch(url, { ...options, signal });
    }

    setTimeout(callback: () => void, delay: number) {
        if (this.lifecycle.signal.aborted) return;
        const timer = window.setTimeout(() => {
            this.timers.delete(timer);
            if (!this.lifecycle.signal.aborted) callback();
        }, delay);
        this.timers.add(timer);
        return timer;
    }

    setInterval(callback: () => void, delay: number) {
        if (this.lifecycle.signal.aborted) return;
        const timer = window.setInterval(callback, delay);
        this.timers.add(timer);
        return timer;
    }

    mountOverlay(element: HTMLElement) {
        this.overlays.add(element);
        element.addEventListener('hidden.bs.modal', () => this.overlays.delete(element), { once: true });
        document.body.append(element);
    }

    dispose() {
        if (this.lifecycle.signal.aborted) return;
        this.lifecycle.abort();
        for (const timer of this.timers) window.clearTimeout(timer);
        this.onDispose();
        for (const element of this.modals) {
            const instance = bootstrap.Modal.getInstance(element);
            if (!instance) continue;
            // Finish Bootstrap's backdrop and dialog transitions before disposing the instance.
            const finishBackdrop = () => document.querySelector('.modal-backdrop')?.dispatchEvent(new Event('transitionend'));
            finishBackdrop();
            element.querySelector('.modal-dialog')?.dispatchEvent(new Event('transitionend'));
            element.classList.remove('fade');
            instance.hide();
            element.dispatchEvent(new Event('transitionend'));
            finishBackdrop();
            if (bootstrap.Modal.getInstance(element) === instance) instance.dispose();
        }
        for (const chart of Object.values(this.charts)) chart?.destroy();
        if (this.modalBodyStyle) {
            document.body.classList.remove('modal-open');
            document.body.style.overflow = this.modalBodyStyle.overflow;
            document.body.style.paddingRight = this.modalBodyStyle.paddingRight;
            document.body.removeAttribute('data-bs-overflow');
            document.body.removeAttribute('data-bs-padding-right');
        }
        for (const element of this.overlays) element.remove();
    }

    trackModals() {
        this.listen(document, 'show.bs.modal', event => {
            if (!(event.target instanceof HTMLElement)) return;
            this.modals.add(event.target);
            this.modalBodyStyle ??= {
                overflow: document.body.style.overflow,
                paddingRight: document.body.style.paddingRight,
            };
        });
    }

    escapeHtml(str: unknown) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    syncAdvancedFilters(details: Element) {
        const count = [...details.querySelectorAll('select')].filter(select => select.selectedIndex > 0).length;
        const badge = details.querySelector<HTMLElement>('.cabecs-active-filters');
        if (!badge) return;
        badge.hidden = count === 0;
        badge.textContent = count ? count + ' active' : '';
    }

    populateFilter(id: string, all: string, entries: [string, string][]) {
        const select = document.getElementById(id);
        if (!(select instanceof HTMLSelectElement)) return '';
        const current = select.value;
        select.replaceChildren(new Option(all, ''), ...entries.map(([value, text]) => new Option(text, value)));
        if (entries.some(([value]) => value === current)) select.value = current;
        const details = select.closest('.cabecs-more-filters');
        if (details) this.syncAdvancedFilters(details);
        return select.value;
    }

    populateDateFilters(prefix: string, dates: string[], filters: Record<string, string>) {
        const calendar = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
        const options = [...new Set(dates.filter(Boolean))].sort().reverse().map<[string, string]>(date =>
            [date, calendar.format(new Date(date + 'T00:00:00Z'))]);
        filters.fromDate = this.populateFilter(prefix + 'FromDate', 'Any date', options);
        filters.toDate = this.populateFilter(prefix + 'ToDate', 'Any date', options);
    }

    convertToCSV(data: Record<string, unknown>[]) {
        if (data.length === 0) return '';
        
        const headers = Object.keys(data[0]);
        const csvRows = [headers.join(',')];
        
        for (const row of data) {
            const values = headers.map(header => {
                const value = String(row[header] ?? '');
                const safe = /^[=+\-@\t\r\n]/.test(value) ? "'" + value : value;
                return `"${safe.replaceAll('"', '""')}"`;
            });
            csvRows.push(values.join(','));
        }
        
        return csvRows.join('\n');
    }

    getStatusBadgeClass(status: string) {
        switch(status) {
            case 'present': return 'success';
            case 'late': return 'warning';
            case 'absent': return 'danger';
            case 'left_early': return 'info';
            default: return 'secondary';
        }
    }

    formatDateTime(dateTimeString: string | number | Date) {
        if (!dateTimeString) return 'N/A';
        
        const date = new Date(dateTimeString);
        return date.toLocaleString();
    }

    showNotification(message: string, type = 'info') {
        if (this.lifecycle.signal.aborted) return;
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `alert alert-${type} alert-dismissible fade show position-fixed`;
        notification.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px;';
        notification.innerHTML = cleanMarkup(`
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `);
        
        this.mountOverlay(notification);
        
        // Auto-remove after 5 seconds
        this.setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
            this.overlays.delete(notification);
        }, 5000);
    }
}
