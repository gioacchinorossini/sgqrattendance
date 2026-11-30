import { AdminController, bootstrap } from '@/admin-ui/controller';
import LocationsController from '../locations/controller';
import OrganizersController from '../organizers/controller';

export class EventReferenceRuntime extends AdminController {
  private readonly locations: LocationsController;
  private readonly organizers: OrganizersController;

  constructor(onLocations: (names: string[]) => void, onOrganizers: (names: string[]) => void, private readonly ready: () => void) {
    super();
    this.locations = new LocationsController([], undefined, rows => onLocations(rows.map(row => row.name)));
    this.organizers = new OrganizersController(rows => onOrganizers(rows.map(row => row.name)));
  }

  async initialize() {
    this.locations.bind();
    this.organizers.bind();
    const editor = document.getElementById('createEventModal');
    if (!editor) return;
    this.listen(editor, 'show.bs.modal', event => {
      if (!(event as Event & { relatedTarget?: Element }).relatedTarget) return;
      void this.locations.loadLocations();
      void this.organizers.loadOrganizers();
    });
    for (const modalId of ['createLocationModal', 'createOrganizerModal']) {
      const modal = document.getElementById(modalId);
      let returningToEditor = false;
      this.listen(modal, 'show.bs.modal', event => {
        returningToEditor = editor.contains((event as Event & { relatedTarget?: Element }).relatedTarget ?? null);
      });
      this.listen(modal, 'hidden.bs.modal', () => {
        if (!returningToEditor) return;
        returningToEditor = false;
        bootstrap.Modal.getOrCreateInstance(editor).show();
      });
    }
    this.ready();
  }

  onDispose() {
    this.locations.dispose();
    this.organizers.dispose();
  }
}
