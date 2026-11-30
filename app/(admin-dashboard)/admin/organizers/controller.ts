// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, bootstrap, cleanMarkup } from '@/admin-ui/controller';

export default class OrganizersController extends AdminController {
    organizers = [];

    async initialize() {
        this.bind();
        await this.loadOrganizers();
    }

    bind() {
        // Create Organizer form
        this.listen(document.getElementById('createOrganizerForm'), 'submit', (e) => {
            e.preventDefault();
            this.createOrganizer();
        });
        this.listen(document, 'click', event => {
            const button = event.target.closest('[data-action="delete-organizer"]');
            if (button?.dataset.id) void this.deleteOrganizer(button.dataset.id);
        });
    }

    async loadOrganizers() {
        try {
            const response = await this.request(`${this.apiBaseUrl}/organizers/list`);
            const data = await response.json();
            if (!data.success) throw new Error(data.message || 'Failed to load organizers');
            this.organizers = (data.organizers || []).map(o => ({ id: o.id, name: o.name, description: o.description }));
            this.populateEventOrganizerSelect();
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('Error loading organizers:', error);
            this.showNotification('Error loading organizers', 'error');
        }
    }

    populateEventOrganizerSelect() {
        const select = document.getElementById('eventOrganizerSelect');
        if (!select) return;
        const current = select.value;
        const organizers = (this.organizers || []).slice().sort((a, b) => a.name.localeCompare(b.name));
        select.innerHTML = cleanMarkup('<option value="">Select organizer</option>' +
            organizers.map(o => `<option value="${this.escapeHtml(o.name)}">${this.escapeHtml(o.name)}</option>`).join(''));
        if (current && [...select.options].some(o => o.value === current)) {
            select.value = current;
        }
    }

    async createOrganizer() {
        const form = document.getElementById('createOrganizerForm');
        const formData = new FormData(form);
        const payload = {
            name: formData.get('name'),
            description: formData.get('description')
        };
        if (!payload.name || String(payload.name).trim() === '') {
            this.showNotification('Organizer name is required', 'error');
            return;
        }
        try {
            const res = await this.request(`${this.apiBaseUrl}/organizers/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to create organizer');
            this.showNotification('Organizer added', 'success');
            form.reset();
            bootstrap.Modal.getInstance(document.getElementById('createOrganizerModal'))?.hide();
            await this.loadOrganizers();
        } catch (err) {
            console.error('Error creating organizer:', err);
            this.showNotification('Error creating organizer: ' + err.message, 'error');
        }
    }

    async deleteOrganizer(id) {
        if (!confirm('Delete this organizer?')) return;
        try {
            const res = await this.request(`${this.apiBaseUrl}/organizers/delete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to delete organizer');
            this.showNotification('Organizer deleted', 'success');
            await this.loadOrganizers();
        } catch (err) {
            console.error('Error deleting organizer:', err);
            this.showNotification('Error deleting organizer: ' + err.message, 'error');
        }
    }
}
