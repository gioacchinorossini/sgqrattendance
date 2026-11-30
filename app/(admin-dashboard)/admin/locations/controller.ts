// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import type { LocationRecord } from '@/lib/data/settings';
import { AdminController, bootstrap, cleanMarkup } from '@/admin-ui/controller';

export default class LocationsController extends AdminController {
    locations: LocationRecord[];

    constructor(locations: LocationRecord[] = [], private readonly refresh?: () => void) {
        super();
        this.locations = locations;
    }

    async initialize() {
        this.bind();
    }

    onDispose() {
        this.locationGpsRequest = null;
        this.locationMap?.dispose();
    }

    bind() {
        // Create Location form
        this.listen(document.getElementById('createLocationForm'), 'submit', (e) => {
            e.preventDefault();
            this.createLocation();
        });
        const locationModal = document.getElementById('createLocationModal');
        const locationForm = document.getElementById('createLocationForm');
        this.listen(locationModal, 'show.bs.modal', event => this.prepareLocationForm(event.relatedTarget?.dataset.locationId));
        this.listen(locationModal, 'shown.bs.modal', () => this.showLocationMap(locationModal));
        this.listen(locationModal, 'hidden.bs.modal', () => this.prepareLocationForm());
        this.listen(document.getElementById('useLocationGps'), 'click', () => this.captureLocationGps());
        this.listen(document.getElementById('useLocationMapCenter'), 'click', () => this.locationMap?.selectCenter());
        for (const field of locationForm ? ['latitude', 'longitude', 'radius_meters'] : []) {
            const input = locationForm.elements.namedItem(field);
            this.listen(input, 'input', () => this.locationMap?.update(...this.locationMapValues()));
            if (field !== 'radius_meters') {
                this.listen(input, 'change', () => this.locationMap?.update(...this.locationMapValues(), true));
            }
        }
        this.listen(document, 'click', event => {
            const button = event.target.closest('[data-action="delete-location"]');
            if (button?.dataset.id) void this.deleteLocation(button.dataset.id);
        });
    }

    async loadLocations() {
        try {
            const response = await this.request(`${this.apiBaseUrl}/locations/list`);
            const data = await response.json();
            if (!data.success) throw new Error(data.message || 'Failed to load locations');
            this.locations = data.locations || [];
            this.populateEventLocationSelect();
        } catch (error) {
            if (this.lifecycle.signal.aborted) return;
            console.error('Error loading locations:', error);
            this.showNotification('Error loading locations', 'error');
        }
    }

    populateEventLocationSelect() {
        const select = document.getElementById('eventLocationSelect');
        if (!select) return;
        const current = select.value;
        select.innerHTML = cleanMarkup('<option value="">Select location</option>' +
            (this.locations || [])
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(loc => `<option value="${this.escapeHtml(loc.name)}">${this.escapeHtml(loc.name)}</option>`)
                .join(''));
        if (current && [...select.options].some(o => o.value === current)) {
            select.value = current;
        }
    }

    prepareLocationForm(id) {
        const form = document.getElementById('createLocationForm');
        const location = this.locations.find(item => String(item.id) === id);
        this.locationGpsRequest = null;
        document.getElementById('useLocationGps').disabled = false;
        document.getElementById('locationGpsStatus').textContent = '';
        document.querySelector('#createLocationModal .modal-title').textContent = location ? 'Edit Location' : 'Add Location';
        form.reset();
        form.elements.namedItem('name').readOnly = Boolean(location);
        for (const name of ['id', 'name', 'description', 'latitude', 'longitude', 'radius_meters']) {
            form.elements.namedItem(name).value = location?.[name] ?? '';
        }
    }

    async showLocationMap(modal) {
        if (this.lifecycle.signal.aborted) return;
        const status = document.getElementById('locationMapStatus');
        if (!this.locationMap) {
            status.textContent = 'Loading map…';
            try {
                const { LocationMap, loadMapStyles } = await import('./location-map');
                await loadMapStyles();
                if (this.lifecycle.signal.aborted || !modal.classList.contains('show')) return;
                this.locationMap ??= new LocationMap(
                    document.getElementById('locationMap'), point => this.selectLocationOnMap(point), status);
                status.textContent = '';
            } catch {
                status.textContent = 'The map could not load. GPS and manual coordinates are still available.';
                return;
            }
        }
        this.locationMap.show(...this.locationMapValues());
    }

    locationMapValues() {
        const fields = document.getElementById('createLocationForm').elements;
        return ['latitude', 'longitude', 'radius_meters'].map(name => fields.namedItem(name).valueAsNumber);
    }

    setLocationCoordinates(latitude, longitude, recenter = false) {
        const fields = document.getElementById('createLocationForm').elements;
        fields.namedItem('latitude').value = latitude.toFixed(6);
        fields.namedItem('longitude').value = longitude.toFixed(6);
        const radius = fields.namedItem('radius_meters');
        if (!radius.value && !radius.validity.badInput) radius.value = '100';
        this.locationMap?.update(...this.locationMapValues(), recenter);
    }

    selectLocationOnMap(point) {
        this.locationGpsRequest = null;
        document.getElementById('useLocationGps').disabled = false;
        document.getElementById('locationGpsStatus').textContent = 'Location selected on the map.';
        this.setLocationCoordinates(point.lat, point.lng);
    }

    captureLocationGps() {
        const status = document.getElementById('locationGpsStatus');
        const button = document.getElementById('useLocationGps');
        const request = Symbol();
        if (!navigator.geolocation || !window.isSecureContext) {
            status.textContent = 'GPS requires HTTPS or localhost. You can enter coordinates manually.';
            return;
        }
        this.locationGpsRequest = request;
        button.disabled = true;
        status.textContent = 'Getting your location…';
        const finish = message => {
            button.disabled = false;
            status.textContent = message;
        };
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            if (this.locationGpsRequest !== request) return;
            this.setLocationCoordinates(coords.latitude, coords.longitude, true);
            finish('Location captured. Estimated accuracy: ±' + Math.ceil(coords.accuracy) + ' m.');
        }, error => {
            if (this.locationGpsRequest !== request) return;
            finish(error.code === 1 ? 'Location permission was denied. Enter coordinates manually or allow access.' :
                'Your location could not be determined. Try again or enter coordinates manually.');
        }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    }

    async createLocation() {
        const form = document.getElementById('createLocationForm');
        const formData = new FormData(form);
        const payload = {
            name: formData.get('name'),
            description: formData.get('description'),
            id: formData.get('id')
        };
        for (const name of ['latitude', 'longitude', 'radius_meters']) {
            const value = formData.get(name);
            payload[name] = value === '' ? null : Number(value);
        }
        if (!payload.name || String(payload.name).trim() === '') {
            this.showNotification('Location name is required', 'error');
            return;
        }
        const button = document.querySelector('[form="createLocationForm"][type="submit"]');
        button.disabled = true;
        try {
            const endpoint = payload.id ? 'update' : 'create';
            const res = await this.request(`${this.apiBaseUrl}/locations/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to create location');
            this.showNotification(payload.id ? 'Location updated' : 'Location added', 'success');
            bootstrap.Modal.getInstance(document.getElementById('createLocationModal'))?.hide();
            if (this.refresh) this.refresh();
            else await this.loadLocations();
        } catch (err) {
            console.error('Error creating location:', err);
            this.showNotification('Error creating location: ' + err.message, 'error');
        } finally {
            button.disabled = false;
        }
    }

    async deleteLocation(id) {
        if (!confirm('Delete this location?')) return;
        try {
            const res = await this.request(`${this.apiBaseUrl}/locations/delete`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id })
            });
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to delete location');
            this.showNotification('Location deleted', 'success');
            if (this.refresh) this.refresh();
            else await this.loadLocations();
        } catch (err) {
            console.error('Error deleting location:', err);
            this.showNotification('Error deleting location: ' + err.message, 'error');
        }
    }
}
