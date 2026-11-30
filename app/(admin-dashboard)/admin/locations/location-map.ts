import L from 'leaflet';

const initialView: L.LatLngTuple = [10.67, 122.95];
const zoom = 15;

let stylesReady: Promise<void> | undefined;

export function loadMapStyles() {
  stylesReady ??= new Promise<void>((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/admin-assets/location-map.css';
    link.onload = () => resolve();
    link.onerror = () => {
      link.remove();
      stylesReady = undefined;
      reject(new Error('Map styles could not load.'));
    };
    document.head.append(link);
  });
  return stylesReady;
}

export class LocationMap {
  private readonly map: L.Map;
  private readonly marker: L.Marker;
  private readonly circle: L.Circle;
  private readonly radiusLabel: HTMLElement;
  private readonly radiusFormat: Intl.NumberFormat;
  private readonly select: (point: L.LatLng) => void;

  constructor(container: HTMLElement, selected: (point: L.LatLng) => void, status: HTMLElement) {
    this.map = L.map(container, { scrollWheelZoom: true, touchZoom: true }).setView(initialView, zoom);
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxNativeZoom: 19,
      maxZoom: 21,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    tiles.on('tileerror', () => { status.textContent = 'Map tiles could not load. GPS and manual coordinates are available.'; });
    tiles.on('tileload', () => { status.textContent = ''; });
    tiles.addTo(this.map);
    const legend = new L.Control({ position: 'topright' });
    legend.onAdd = () => L.DomUtil.create('div', 'location-map-radius');
    legend.addTo(this.map);
    this.radiusLabel = legend.getContainer();
    this.radiusLabel.hidden = true;
    this.radiusFormat = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'meter' });
    this.marker = L.marker(initialView, {
      draggable: true,
      title: 'Selected location. Drag to move the pin.',
      icon: L.divIcon({ className: 'location-map-pin', iconSize: [24, 24], iconAnchor: [12, 24] }),
    });
    this.circle = L.circle(initialView, { radius: 0, color: '#b30006', fillOpacity: .16, interactive: false });
    this.select = point => selected(point.wrap());
    this.map.on('click', event => this.select(event.latlng));
    this.marker.on('drag', () => this.circle.setLatLng(this.marker.getLatLng()));
    this.marker.on('dragend', () => this.select(this.marker.getLatLng()));
  }

  selectCenter() {
    this.select(this.map.getCenter());
  }

  dispose() {
    this.map.remove();
  }

  show(latitude: number, longitude: number, radius: number) {
    this.map.invalidateSize({ pan: false });
    this.update(latitude, longitude, radius);
    this.map.setView(this.map.hasLayer(this.marker) ? this.marker.getLatLng() : initialView, zoom);
  }

  update(latitude: number, longitude: number, radius: number, recenter = false) {
    if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
      this.marker.remove();
      this.circle.remove();
      this.radiusLabel.hidden = true;
      return;
    }
    const point: L.LatLngTuple = [latitude, longitude];
    this.marker.setLatLng(point).addTo(this.map);
    if (Number.isInteger(radius) && radius > 0 && radius <= 2147483647) {
      this.circle.setLatLng(point).setRadius(radius).addTo(this.map);
      this.radiusLabel.textContent = 'Radius ' + this.radiusFormat.format(radius);
      this.radiusLabel.hidden = false;
    } else {
      this.circle.remove();
      this.radiusLabel.hidden = true;
    }
    if (recenter) this.map.panTo(point);
  }
}
