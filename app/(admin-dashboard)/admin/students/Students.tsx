export function Students() {
  return (
    <div id={"users"} className={"content-section"}>
      <header className="cabecs-page-heading">
        <h1>User Management</h1>
        <div className="cabecs-page-actions">
          <button className={"btn btn-outline-secondary cabecs-export"} type={"button"} id={"exportUsers"}>
            <i className={"fas fa-download"} aria-hidden={"true"} />
            {" Export CSV "}
          </button>
          <button className={"btn btn-primary"} data-bs-toggle={"modal"} data-bs-target={"#createUserModal"}>
            <i className={"fas fa-plus"} />
            {" Add User "}
          </button>
        </div>
      </header>
      <div className={"cabecs-filters"}>
        <div className={"cabecs-filter-row"}>
          <label className={"cabecs-filter-field"}>
            <span>{"Department"}</span>
            <select className={"form-select"} id={"userDepartmentFilter"}>
              <option value={""}>{"All Departments"}</option>
              <option value={"BED"}>{"BED"}</option>
              <option value={"CASE"}>{"CASE"}</option>
              <option value={"CABECS"}>{"CABECS"}</option>
              <option value={"COE"}>{"COE"}</option>
              <option value={"CHAP"}>{"CHAP"}</option>
            </select>
          </label>
          <label className={"cabecs-filter-field"}>
            <span>{"Year level"}</span>
            <select className={"form-select"} id={"userYearLevelFilter"}>
              <option value={""}>{"All Year Levels"}</option>
              <option value={"1st Year"}>{"1st Year"}</option>
              <option value={"2nd Year"}>{"2nd Year"}</option>
              <option value={"3rd Year"}>{"3rd Year"}</option>
              <option value={"4th Year"}>{"4th Year"}</option>
              <option value={"5th Year"}>{"5th Year"}</option>
              <option value={"Graduate"}>{"Graduate"}</option>
            </select>
          </label>
          <div className={"cabecs-filter-actions"}>
            <button className={"btn btn-sm btn-outline-secondary"} type={"button"} data-admin-action={"clearUserFilters"}>{"Clear filters"}</button>
          </div>
        </div>
        <details className={"cabecs-more-filters"}>
          <summary>
            {"More filters "}
            <span className={"cabecs-active-filters"} hidden />
          </summary>
          <div className={"cabecs-filter-row cabecs-filter-extra"}>
            <label className={"cabecs-filter-field"}>
              <span>{"Role"}</span>
              <select className={"form-select"} id={"userRoleFilter"}>
                <option value={""}>{"All Roles"}</option>
                <option value={"student"}>{"Student"}</option>
                <option value={"admin"}>{"Admin"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Course"}</span>
              <select className={"form-select"} id={"userCourseFilter"}>
                <option value={""}>{"All Courses"}</option>
                <option value={"BSA"}>{"BSA - Bachelor of Science in Accountancy"}</option>
                <option value={"BSAIS"}>{"BSAIS - Bachelor of Science in Accounting Information System"}</option>
                <option value={"BSBA-MM"}>{"BSBA-MM - Bachelor of Science in Business Administration – Marketing Management"}</option>
                <option value={"BSIT"}>{"BSIT - Bachelor of Science in Information Technology"}</option>
                <option value={"BSTMG"}>{"BSTMG - Bachelor of Science in Tourism Management"}</option>
                <option value={"BSHM"}>{"BSHM - Bachelor of Science in Hospitality Management"}</option>
                <option value={"BSPsych"}>{"BSPsych - Bachelor of Science in Psychology"}</option>
                <option value={"BEEd"}>{"BEEd - Bachelor of Elementary Education (General Education)"}</option>
                <option value={"BSEd"}>{"BSEd - Bachelor of Secondary Education (English, Math, Filipino)"}</option>
                <option value={"BCAEd"}>{"BCAEd - Bachelor of Culture and Arts Education"}</option>
                <option value={"BPEd"}>{"BPEd - Bachelor of Physical Education"}</option>
                <option value={"TCP"}>{"TCP - Teacher Certificate Program"}</option>
                <option value={"BSCE"}>{"BSCE - Bachelor of Science in Civil Engineering"}</option>
                <option value={"BSCHE"}>{"BSCHE - Bachelor of Science in Chemical Engineering"}</option>
                <option value={"BSME"}>{"BSME - Bachelor of Science in Mechanical Engineering"}</option>
                <option value={"BSN"}>{"BSN - Bachelor of Science in Nursing"}</option>
                <option value={"BSMT"}>{"BSMT - Bachelor of Science in Medical Technology"}</option>
                <option value={"BSP"}>{"BSP - Bachelor of Science in Pharmacy"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Gender"}</span>
              <select className={"form-select"} id={"userGenderFilter"}>
                <option value={""}>{"All Genders"}</option>
                <option value={"male"}>{"Male"}</option>
                <option value={"female"}>{"Female"}</option>
              </select>
            </label>
            <label className={"cabecs-filter-field"}>
              <span>{"Sort by"}</span>
              <select className={"form-select"} id={"userSortBy"}>
                <option value={"name_asc"}>{"Name — A to Z"}</option>
                <option value={"name_desc"}>{"Name — Z to A"}</option>
                <option value={"created_newest"}>{"Created — Newest first"}</option>
                <option value={"created_oldest"}>{"Created — Oldest first"}</option>
                <option value={"year_asc"}>{"Year level — Asc"}</option>
                <option value={"year_desc"}>{"Year level — Desc"}</option>
                <option value={"dept_asc"}>{"Department — A to Z"}</option>
                <option value={"dept_desc"}>{"Department — Z to A"}</option>
                <option value={"course_asc"}>{"Course — A to Z"}</option>
                <option value={"course_desc"}>{"Course — Z to A"}</option>
                <option value={"role_asc"}>{"Role — A to Z"}</option>
                <option value={"role_desc"}>{"Role — Z to A"}</option>
              </select>
            </label>
          </div>
        </details>
      </div>
      <div className="table-responsive cabecs-table-panel">
        <table className={"table table-bordered"} id={"usersTable"}>
          <thead>
            <tr>
              <th>{"Name"}</th>
              <th>{"Student ID"}</th>
              <th>{"Email"}</th>
              <th>{"Year Level"}</th>
              <th>{"Department"}</th>
              <th>{"Course"}</th>
              <th>{"Gender"}</th>
              <th>{"Role"}</th>
              <th>{"Created"}</th>
              <th>{"Updated"}</th>
              <th>{"Actions"}</th>
            </tr>
          </thead>
          <tbody id={"usersTableBody"}>
            <tr>
              <td colSpan={10} className={"text-center text-muted"}>
                <i className={"fas fa-spinner fa-spin"} />
                {" Loading users... "}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
