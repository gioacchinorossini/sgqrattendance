import type { LocationRecord } from '@/lib/data/settings';

export function Locations({ locations }: { locations: LocationRecord[] }) {
  return (
    <div id={"locations"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>Locations</h1>
        <button className={"btn btn-primary"} data-bs-toggle={"modal"} data-bs-target={"#createLocationModal"}>
          <i className={"fas fa-plus"} />
          {" Add Location "}
        </button>
      </header>
      <div className="table-responsive cabecs-table-panel">
        <table className={"table table-bordered"} id={"locationsTable"}>
          <thead>
            <tr>
              <th>{"Name"}</th>
              <th>{"Description"}</th>
              <th>{"GPS coordinates"}</th>
              <th>{"Radius"}</th>
              <th>{"Actions"}</th>
            </tr>
          </thead>
          <tbody id={"locationsTableBody"}>
            {locations.map(location => (
              <tr key={location.id}>
                <td>{location.name}</td>
                <td>{location.description}</td>
                <td>{location.latitude == null || location.longitude == null
                  ? '?' : [location.latitude, location.longitude].map(value => Number(value).toFixed(6)).join(', ')}</td>
                <td>{location.radius_meters == null ? '?' : location.radius_meters + ' m'}</td>
                <td>
                  <button type="button" className="btn btn-outline-primary btn-sm" data-bs-toggle="modal"
                    data-bs-target="#createLocationModal" data-location-id={location.id} aria-label="Edit location">
                    <i className="fas fa-pen" aria-hidden="true" />
                  </button>
                  <button type="button" className="btn btn-outline-danger btn-sm" data-action="delete-location"
                    data-id={location.id} aria-label="Delete location">
                    <i className="fas fa-trash" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {locations.length === 0 && <tr><td colSpan={5} className="text-center text-muted">No locations yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
