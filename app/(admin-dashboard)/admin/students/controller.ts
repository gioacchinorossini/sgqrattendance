// @ts-nocheck
// Preserves the existing DOM bindings for this admin feature.
import { AdminController, bootstrap, cleanMarkup, cleanTableRows } from '@/admin-ui/controller';

export default class StudentsController extends AdminController {
    async initialize() {
        this.bindFilters();
        this.onActions({
            viewUserHistory: id => this.viewUserHistory(id),
            editUser: id => this.editUser(id),
            deleteUser: id => this.deleteUser(id),
            clearUserFilters: id => this.clearUserFilters(id),
        });
        this.listen(document.getElementById('createUserForm'), 'submit', (e) => {
            e.preventDefault();
            this.createUser();
        });
        // User filters
        this.listen(document.getElementById('userDepartmentFilter'), 'change', () => {
            this.filterUsers();
        });
        this.listen(document.getElementById('userYearLevelFilter'), 'change', () => {
            this.filterUsers();
        });
        this.listen(document.getElementById('userCourseFilter'), 'change', () => {
            this.filterUsers();
        });
        this.listen(document.getElementById('userGenderFilter'), 'change', () => {
            this.filterUsers();
        });
        this.listen(document.getElementById('userRoleFilter'), 'change', () => {
            this.filterUsers();
        });
        this.listen(document.getElementById('userSortBy'), 'change', () => {
            this.sortUsers();
        });

        // Export users
        this.listen(document.getElementById('exportUsers'), 'click', () => {
            this.exportUsersData();
        });
        await this.loadUsers();
    }

    async loadUsers() {
        await super.loadUsers();
        if (!this.lifecycle.signal.aborted) this.updateUsersTable();
    }

    updateUsersTable() {
        const tbody = document.getElementById('usersTableBody');
        if (!tbody) return;
        if (this.users.length === 0) {
            tbody.innerHTML = cleanTableRows('<tr><td colspan="10" class="text-center text-muted">No users found</td></tr>');
            return;
        }

        tbody.innerHTML = cleanTableRows(this.users.map(user => `
            <tr data-department="${user.department || ''}" data-year-level="${user.year_level || ''}" data-course="${user.course || ''}" data-gender="${user.gender || ''}" data-role="${user.role}" data-created-at="${user.created_at}">
                <td>${user.name}</td>
                <td>${user.student_id}</td>
                <td>${user.email}</td>
                <td>${user.year_level || 'N/A'}</td>
                <td>${user.department || 'N/A'}</td>
                <td>${user.course || 'N/A'}</td>
                <td>${user.gender || 'N/A'}</td>
                <td>
                    <span class="badge ${user.role === 'admin' ? 'badge-danger' : 'badge-info'}">
                        ${user.role}
                    </span>
                </td>
                <td>${this.formatDateTime(user.created_at)}</td>
                <td>${user.updated_at ? this.formatDateTime(user.updated_at) : 'Never'}</td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-secondary" data-admin-action="viewUserHistory" data-admin-id="${user.id}" title="View Attendance History">
                            <i class="fas fa-history"></i>
                        </button>
                        <button class="btn btn-outline-primary" data-admin-action="editUser" data-admin-id="${user.id}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn btn-outline-danger" data-admin-action="deleteUser" data-admin-id="${user.id}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `).join(''));
    }

    async createUser() {
        const form = document.getElementById('createUserForm');
        const formData = new FormData(form);
        
        // Convert form data to JSON format that backend expects
        const userData = {
            name: formData.get('name'),
            studentId: formData.get('student_id'), // Backend expects 'studentId'
            email: formData.get('email'),
            password: formData.get('password'),
            role: formData.get('role')
        };
        
        try {
            const response = await this.request(`${this.apiBaseUrl}/users/admin_create`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });
            
            const data = await response.json();
            
            if (data.success) {
                this.showNotification('User created successfully!', 'success');
                form.reset();
                bootstrap.Modal.getInstance(document.getElementById('createUserModal')).hide();
                this.loadUsers();
            } else {
                throw new Error(data.message || 'Failed to create user');
            }
        } catch (error) {
            console.error('Error creating user:', error);
            this.showNotification('Error creating user: ' + error.message, 'error');
        }
    }

    filterUsers() {
        const deptFilter = document.getElementById('userDepartmentFilter');
        const yearFilter = document.getElementById('userYearLevelFilter');
        const courseFilter = document.getElementById('userCourseFilter');
        const genderFilter = document.getElementById('userGenderFilter');
        const roleFilter = document.getElementById('userRoleFilter');
        const tbody = document.getElementById('usersTable');
        
        if (!deptFilter || !yearFilter || !courseFilter || !genderFilter || !roleFilter || !tbody) return;
        
        const selectedDept = deptFilter.value;
        const selectedYear = yearFilter.value;
        const selectedCourse = courseFilter.value;
        const selectedGender = genderFilter.value;
        const selectedRole = roleFilter.value;
        
        const rows = tbody.querySelectorAll('tbody tr');
        let visibleCount = 0;
        
        rows.forEach(row => {
            const rowDept = row.getAttribute('data-department');
            const rowYear = row.getAttribute('data-year-level');
            const rowCourse = row.getAttribute('data-course');
            const rowGender = row.getAttribute('data-gender');
            const rowRole = row.getAttribute('data-role');
            
            const deptMatch = !selectedDept || rowDept === selectedDept;
            const yearMatch = !selectedYear || rowYear === selectedYear;
            const courseMatch = !selectedCourse || rowCourse === selectedCourse;
            const genderMatch = !selectedGender || rowGender === selectedGender;
            const roleMatch = !selectedRole || rowRole === selectedRole;
            
            if (deptMatch && yearMatch && courseMatch && genderMatch && roleMatch) {
                row.style.display = '';
                visibleCount++;
            } else {
                row.style.display = 'none';
            }
        });
        
        // Update empty message if needed
        const emptyRow = tbody.querySelector('tr[data-year-level=""]');
        if (emptyRow) {
            emptyRow.style.display = visibleCount === 0 ? '' : 'none';
        }

        // After filtering, ensure current sort is applied
        this.sortUsers();
    }

    clearUserFilters() {
        const deptFilter = document.getElementById('userDepartmentFilter');
        const yearFilter = document.getElementById('userYearLevelFilter');
        const courseFilter = document.getElementById('userCourseFilter');
        const genderFilter = document.getElementById('userGenderFilter');
        const roleFilter = document.getElementById('userRoleFilter');
        const sortSelect = document.getElementById('userSortBy');
        
        if (deptFilter) deptFilter.value = '';
        if (yearFilter) yearFilter.value = '';
        if (courseFilter) courseFilter.value = '';
        if (genderFilter) genderFilter.value = '';
        if (roleFilter) roleFilter.value = '';
        if (sortSelect) sortSelect.value = 'name_asc';
        
        this.filterUsers();
    }

    sortUsers() {
        const tbody = document.querySelector('#usersTable tbody');
        const sortSelect = document.getElementById('userSortBy');
        if (!tbody || !sortSelect) return;

        const rows = Array.from(tbody.querySelectorAll('tr'))
            .filter(r => r.style.display !== 'none');

        const getText = (el, selector) => (el.querySelector(selector)?.textContent || '').trim();
        const getRowDate = (el) => {
            const raw = el.getAttribute('data-created-at');
            // Backend returns 'Y-m-d H:i:s'. Interpret as local time safely.
            const isoLike = raw ? raw.replace(' ', 'T') : '';
            const d = isoLike ? new Date(isoLike) : null;
            return d && !isNaN(d) ? d : new Date(0);
        };
        const getYearLevelRank = (txt) => {
            const map = {
                '1st Year': 1,
                '2nd Year': 2,
                '3rd Year': 3,
                '4th Year': 4,
                '5th Year': 5,
                'Graduate': 6
            };
            return map[txt] ?? 999;
        };

        const mode = sortSelect.value || 'name_asc';
        const collator = new Intl.Collator(undefined, { sensitivity: 'base' });

        const compare = {
            'name_asc': (a, b) => collator.compare(getText(a, 'td:nth-child(1)'), getText(b, 'td:nth-child(1)')),
            'name_desc': (a, b) => collator.compare(getText(b, 'td:nth-child(1)'), getText(a, 'td:nth-child(1)')),
            'created_newest': (a, b) => getRowDate(b) - getRowDate(a),
            'created_oldest': (a, b) => getRowDate(a) - getRowDate(b),
            'year_asc': (a, b) => getYearLevelRank(getText(a, 'td:nth-child(4)')) - getYearLevelRank(getText(b, 'td:nth-child(4)')),
            'year_desc': (a, b) => getYearLevelRank(getText(b, 'td:nth-child(4)')) - getYearLevelRank(getText(a, 'td:nth-child(4)')),
            'dept_asc': (a, b) => collator.compare(getText(a, 'td:nth-child(5)'), getText(b, 'td:nth-child(5)')),
            'dept_desc': (a, b) => collator.compare(getText(b, 'td:nth-child(5)'), getText(a, 'td:nth-child(5)')),
            'course_asc': (a, b) => collator.compare(getText(a, 'td:nth-child(6)'), getText(b, 'td:nth-child(6)')),
            'course_desc': (a, b) => collator.compare(getText(b, 'td:nth-child(6)'), getText(a, 'td:nth-child(6)')),
            'role_asc': (a, b) => collator.compare(getText(a, 'td:nth-child(8)'), getText(b, 'td:nth-child(8)')),
            'role_desc': (a, b) => collator.compare(getText(b, 'td:nth-child(8)'), getText(a, 'td:nth-child(8)')),
        }[mode] || ((a, b) => 0);

        // Stable sort: attach index
        const decorated = rows.map((row, idx) => ({ row, idx }));
        decorated.sort((a, b) => {
            const res = compare(a.row, b.row);
            return res !== 0 ? res : a.idx - b.idx;
        });

        // Re-append in new order, keeping hidden rows in place
        decorated.forEach(d => tbody.appendChild(d.row));
    }

    exportUsersData() {
        const visibleUsers = this.getVisibleUsers();
        const csvContent = this.convertUsersToCSV(visibleUsers);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'users_data.csv';
        link.click();
    }

    getVisibleUsers() {
        const tbody = document.getElementById('usersTable');
        if (!tbody) return [];
        
        const visibleRows = tbody.querySelectorAll('tbody tr:not([style*="display: none"])');
        const visibleUsers = [];
        
        visibleRows.forEach(row => {
            const userId = row.querySelector('button[onclick*="editUser"]')?.getAttribute('onclick')?.match(/\d+/)?.[0];
            if (userId) {
                const user = this.users.find(u => String(u.id) === String(userId));
                if (user) {
                    visibleUsers.push(user);
                }
            }
        });
        
        return visibleUsers;
    }

    convertUsersToCSV(users) {
        if (users.length === 0) return '';
        
        const headers = ['Name', 'Student ID', 'Email', 'Year Level', 'Department', 'Gender', 'Role', 'Created At', 'Updated At'];
        const csvRows = [headers.join(',')];
        
        for (const user of users) {
            const values = [
                `"${user.name}"`,
                `"${user.student_id}"`,
                `"${user.email}"`,
                `"${user.year_level || 'N/A'}"`,
                `"${user.department || 'N/A'}"`,
                `"${user.gender || 'N/A'}"`,
                `"${user.role}"`,
                `"${user.created_at}"`,
                `"${user.updated_at || 'Never'}"`
            ];
            csvRows.push(values.join(','));
        }
        
        return csvRows.join('\n');
    }

    editUser(userId) {
        const user = this.users.find(u => String(u.id) === String(userId));
        if (!user) {
            this.showNotification('User not found', 'danger');
            return;
        }

        // Create edit user modal
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.dataset.modalType = 'editUser';
        modal.setAttribute('aria-labelledby', 'editUserTitle');
        modal.dataset.modalPayload = String(user.id);
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog modal-lg">
                <form class="modal-content" id="editUserForm">
                    <div class="modal-header">
                        <h2 class="modal-title" id="editUserTitle">Edit User</h2>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body">
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label" for="editFullName">Full Name *</label>
                                        <input type="text" class="form-control" id="editFullName" name="full_name" value="${this.escapeHtml(user.name)}" required>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label" for="editStudentId">Student ID *</label>
                                        <input type="text" class="form-control" id="editStudentId" name="student_id" value="${this.escapeHtml(user.student_id)}" required>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserEmail">Email *</label>
                                        <input type="email" class="form-control" id="editUserEmail" name="email" value="${this.escapeHtml(user.email)}" required>
                                    </div>
                                </div>
                                <div class="col-md-6">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserRole">Role</label>
                                        <select class="form-select" id="editUserRole" name="account_role">
                                            <option value="student" ${user.role === 'student' ? 'selected' : ''}>Student</option>
                                            <option value="officer" ${user.role === 'officer' ? 'selected' : ''}>Officer</option>
                                            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Administrator</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div class="row">
                                <div class="col-md-4">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserYear">Year Level</label>
                                        <select class="form-select" id="editUserYear" name="year_level">
                                            <option value="">Select Year Level</option>
                                            <option value="1st Year" ${user.year_level === '1st Year' ? 'selected' : ''}>1st Year</option>
                                            <option value="2nd Year" ${user.year_level === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                                            <option value="3rd Year" ${user.year_level === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                                            <option value="4th Year" ${user.year_level === '4th Year' ? 'selected' : ''}>4th Year</option>
                                            <option value="5th Year" ${user.year_level === '5th Year' ? 'selected' : ''}>5th Year</option>
                                            <option value="Graduate" ${user.year_level === 'Graduate' ? 'selected' : ''}>Graduate</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserDepartment">Department</label>
                                        <select class="form-select" id="editUserDepartment" name="department">
                                            <option value="">Select Department</option>
                                            <option value="BED" ${user.department === 'BED' ? 'selected' : ''}>BED</option>
                                            <option value="CASE" ${user.department === 'CASE' ? 'selected' : ''}>CASE</option>
                                            <option value="CABECS" ${user.department === 'CABECS' ? 'selected' : ''}>CABECS</option>
                                            <option value="COE" ${user.department === 'COE' ? 'selected' : ''}>COE</option>
                                            <option value="CHAP" ${user.department === 'CHAP' ? 'selected' : ''}>CHAP</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserCourse">Course</label>
                                        <select class="form-select" id="editUserCourse" name="course">
                                            <option value="">Select Course</option>
                                            <option value="BSA" ${user.course === 'BSA' ? 'selected' : ''}>BSA - Bachelor of Science in Accountancy</option>
                                            <option value="BSAIS" ${user.course === 'BSAIS' ? 'selected' : ''}>BSAIS - Bachelor of Science in Accounting Information System</option>
                                            <option value="BSBA-MM" ${user.course === 'BSBA-MM' ? 'selected' : ''}>BSBA-MM - Bachelor of Science in Business Administration – Marketing Management</option>
                                            <option value="BSIT" ${user.course === 'BSIT' ? 'selected' : ''}>BSIT - Bachelor of Science in Information Technology</option>
                                            <option value="BSTMG" ${user.course === 'BSTMG' ? 'selected' : ''}>BSTMG - Bachelor of Science in Tourism Management</option>
                                            <option value="BSHM" ${user.course === 'BSHM' ? 'selected' : ''}>BSHM - Bachelor of Science in Hospitality Management</option>
                                            <option value="BSPsych" ${user.course === 'BSPsych' ? 'selected' : ''}>BSPsych - Bachelor of Science in Psychology</option>
                                            <option value="BEEd" ${user.course === 'BEEd' ? 'selected' : ''}>BEEd - Bachelor of Elementary Education (General Education)</option>
                                            <option value="BSEd" ${user.course === 'BSEd' ? 'selected' : ''}>BSEd - Bachelor of Secondary Education (English, Math, Filipino)</option>
                                            <option value="BCAEd" ${user.course === 'BCAEd' ? 'selected' : ''}>BCAEd - Bachelor of Culture and Arts Education</option>
                                            <option value="BPEd" ${user.course === 'BPEd' ? 'selected' : ''}>BPEd - Bachelor of Physical Education</option>
                                            <option value="TCP" ${user.course === 'TCP' ? 'selected' : ''}>TCP - Teacher Certificate Program</option>
                                            <option value="BSCE" ${user.course === 'BSCE' ? 'selected' : ''}>BSCE - Bachelor of Science in Civil Engineering</option>
                                            <option value="BSCHE" ${user.course === 'BSCHE' ? 'selected' : ''}>BSCHE - Bachelor of Science in Chemical Engineering</option>
                                            <option value="BSME" ${user.course === 'BSME' ? 'selected' : ''}>BSME - Bachelor of Science in Mechanical Engineering</option>
                                            <option value="BSN" ${user.course === 'BSN' ? 'selected' : ''}>BSN - Bachelor of Science in Nursing</option>
                                            <option value="BSMT" ${user.course === 'BSMT' ? 'selected' : ''}>BSMT - Bachelor of Science in Medical Technology</option>
                                            <option value="BSP" ${user.course === 'BSP' ? 'selected' : ''}>BSP - Bachelor of Science in Pharmacy</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-md-4">
                                    <div class="mb-3">
                                        <label class="form-label" for="editUserGender">Gender</label>
                                        <select class="form-select" id="editUserGender" name="gender">
                                            <option value="">Select Gender</option>
                                            <option value="male" ${user.gender === 'male' ? 'selected' : ''}>Male</option>
                                            <option value="female" ${user.gender === 'female' ? 'selected' : ''}>Female</option>
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div class="mb-3">
                                <label class="form-label" for="editUserBirthdate">Birthdate</label>
                                <input type="date" class="form-control" id="editUserBirthdate" name="birthdate" value="${this.escapeHtml(user.birthdate || '')}">
                            </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="submit" class="btn btn-primary">Update User</button>
                    </div>
                </form>
            </div>`);

        this.mountOverlay(modal);
        const bootstrapModal = new bootstrap.Modal(modal);
        bootstrapModal.show();

        // Setup form submission
        const form = modal.querySelector('#editUserForm');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (await this.updateUser(form, user.id)) bootstrapModal.hide();
        });

        modal.addEventListener('hidden.bs.modal', () => {
            modal.remove();
        });
    }

    async updateUser(form, userId) {
        const formData = new FormData(form);
        const userData = {
            id: userId,
            name: formData.get('full_name'),
            email: formData.get('email'),
            student_id: formData.get('student_id'),
            year_level: formData.get('year_level'),
            department: formData.get('department'),
            course: formData.get('course'),
            gender: formData.get('gender'),
            birthdate: formData.get('birthdate'),
            role: formData.get('account_role')
        };

        try {
            const response = await this.request(`${this.apiBaseUrl}/users/admin_update`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });

            const data = await response.json();

            if (data.success) {
                this.showNotification('User updated successfully!', 'success');
                // Refresh users list
                await this.loadUsers();
                return true;
            } else {
                throw new Error(data.message || 'Failed to update user');
            }
        } catch (error) {
            console.error('Error updating user:', error);
            this.showNotification('Error updating user: ' + error.message, 'error');
        }
    }

    deleteUser(userId) {
        if (confirm('Are you sure you want to delete this user?')) {
            this.showNotification('Delete user functionality coming soon...', 'info');
        }
    }

    async viewUserHistory(userId) {
        const user = this.users.find(u => String(u.id) === String(userId));
        if (!user) {
            this.showNotification('User not found', 'danger');
            return;
        }

        // Fetch attendance history for the user
        let attendances = [];
        try {
            const url = `${this.apiBaseUrl}/attendance/list_by_user?userId=${encodeURIComponent(userId)}`;
            const res = await this.request(url);
            const data = await res.json();
            if (!data.success) throw new Error(data.message || 'Failed to load history');
            attendances = data.attendances || [];
        } catch (err) {
            console.error('Failed to load user history', err);
            this.showNotification('Error loading attendance history', 'danger');
            return;
        }

        // Build rows
        const rowsHtml = attendances.length ? attendances.map(a => {
            const eventTitle = a.eventTitle || (this.events.find(e => String(e.id) === String(a.eventId))?.title || 'Unknown Event');
            const dateRange = a.eventStartTime && a.eventEndTime
                ? `${this.formatDateTime(a.eventStartTime)} to ${this.formatDateTime(a.eventEndTime)}`
                : (a.checkInTime ? this.formatDateTime(a.checkInTime) : 'N/A');
            const checkIn = a.checkInTime ? this.formatDateTime(a.checkInTime) : '—';
            const checkOut = a.checkOutTime ? this.formatDateTime(a.checkOutTime) : '—';
            const statusBadge = `<span class="badge badge-${this.getStatusBadgeClass(a.status)}">${a.status}</span>`;
            return `
                <tr>
                    <td>${eventTitle}</td>
                    <td>${dateRange}</td>
                    <td>${checkIn}</td>
                    <td>${checkOut}</td>
                    <td>${statusBadge}</td>
                    <td>${a.location || 'N/A'}</td>
                </tr>
            `;
        }).join('') : '<tr><td colspan="6" class="text-center text-muted">No attendance records</td></tr>';

        // Modal HTML
        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.dataset.modalType = 'userHistory';
        modal.dataset.modalPayload = String(user.id);
        modal.innerHTML = cleanMarkup(`
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title"><i class="fas fa-history"></i> Attendance History — ${user.name}</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="row mb-3">
                            <div class="col-md-8">
                                <div><strong>Student ID:</strong> ${user.student_id}</div>
                                <div class="small text-muted">${user.email}</div>
                            </div>
                            <div class="col-md-4 text-md-end">
                                <div><strong>Department:</strong> ${user.department || 'N/A'}</div>
                                <div><strong>Year Level:</strong> ${user.year_level || 'N/A'}</div>
                            </div>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-bordered">
                                <thead>
                                    <tr>
                                        <th>Event</th>
                                        <th>Event Date</th>
                                        <th>Check In</th>
                                        <th>Check Out</th>
                                        <th>Status</th>
                                        <th>Location</th>
                                    </tr>
                                </thead>
                                <tbody>${rowsHtml}</tbody>
                            </table>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-outline-success btn-sm" id="exportUserHistory">
                            <i class="fas fa-download"></i> Export CSV
                        </button>
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>`);

        this.mountOverlay(modal);
        const bsModal = new bootstrap.Modal(modal);
        bsModal.show();

        // Export handler
        modal.querySelector('#exportUserHistory')?.addEventListener('click', () => {
            try {
                const mapped = attendances.map(a => ({
                    eventTitle: a.eventTitle || (this.events.find(e => String(e.id) === String(a.eventId))?.title || ''),
                    eventStartTime: a.eventStartTime || '',
                    eventEndTime: a.eventEndTime || '',
                    checkInTime: a.checkInTime || '',
                    checkOutTime: a.checkOutTime || '',
                    status: a.status || '',
                    location: a.location || ''
                }));
                const csv = this.convertToCSV(mapped);
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                const dateStr = new Date().toISOString().split('T')[0];
                link.download = `attendance_history_${user.student_id || user.id}_${dateStr}.csv`;
                link.click();
            } catch (e) {
                console.error('Export failed', e);
                this.showNotification('Failed to export CSV', 'danger');
            }
        });

        modal.addEventListener('hidden.bs.modal', () => {
            modal.remove();
        });
    }
}
