export const reportDefaults = { date_filter: 'all', status_filter: 'all', sort_by: 'date' };

export const reportChoices = {
  date_filter: { all: 'All Time', today: 'Today', week: 'This Week', month: 'This Month', quarter: 'This Quarter', year: 'This Year' },
  status_filter: { all: 'All Statuses', active: 'Active', completed: 'Completed', upcoming: 'Upcoming', inactive: 'Inactive' },
  sort_by: { date: 'Date', attendance: 'Attendance Count', title: 'Title', location: 'Location' },
};
