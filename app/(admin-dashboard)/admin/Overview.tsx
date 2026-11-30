import type { dashboardOverview } from '@/lib/data/attendance';

export function Overview({ summary }: { summary: Awaited<ReturnType<typeof dashboardOverview>> }) {
  const { departments, totals } = summary;
  const students = departments.reduce((sum, item) => sum + item.students, 0);
  const departmentCount = departments.filter(item => item.department !== 'Unassigned').length;
  return (
    <div id={"dashboard"} className={"content-section"}>
      <h1 className={"cabecs-page-title"}>{"Overview"}</h1>
      <div className={"cabecs-stats"}>
        <div className={"cabecs-stat"}>
          <div>
            <strong id={"overviewStudents"}>{students.toLocaleString()}</strong>
            <span>{"Total Students"}</span>
          </div>
          <span className={"cabecs-stat-icon blue"}>
            <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
              <path d={"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"} />
              <path d={"M16 3.128a4 4 0 0 1 0 7.744"} />
              <path d={"M22 21v-2a4 4 0 0 0-3-3.87"} />
              <circle cx={"9"} cy={"7"} r={"4"} />
            </svg>
          </span>
        </div>
        <div className={"cabecs-stat"}>
          <div>
            <strong id={"overviewToday"}>{totals.today.toLocaleString()}</strong>
            <span>{"Today's Attendance"}</span>
          </div>
          <span className={"cabecs-stat-icon yellow"}>
            <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
              <path d={"m16 11 2 2 4-4"} />
              <path d={"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"} />
              <circle cx={"9"} cy={"7"} r={"4"} />
            </svg>
          </span>
        </div>
        <div className={"cabecs-stat"}>
          <div>
            <strong id={"overviewRecords"}>{totals.records.toLocaleString()}</strong>
            <span>{"All-Time Records"}</span>
          </div>
          <span className={"cabecs-stat-icon red"}>
            <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
              <ellipse cx={"12"} cy={"5"} rx={"9"} ry={"3"} />
              <path d={"M3 5V19A9 3 0 0 0 21 19V5"} />
              <path d={"M3 12A9 3 0 0 0 21 12"} />
            </svg>
          </span>
        </div>
      </div>

      <section className={"card cabecs-home-card"}>
        <h2 className="card-header">Departments <span className="cabecs-metric-count" id="overviewDepartments">{departmentCount.toLocaleString()}</span></h2>
        <div className={"card-body table-responsive"}>
          <table className={"table"}>
            <thead>
              <tr>
                <th scope={"col"}>{"Department"}</th>
                <th scope={"col"}>{"Students"}</th>
                <th scope={"col"}>{"Today's Attendance"}</th>
              </tr>
            </thead>
            <tbody id={"departmentOverview"}>
              {departments.map(item => (
                <tr key={item.department}>
                  <td><span className="cabecs-department">{item.department}</span></td>
                  <td><strong>{item.students}</strong></td>
                  <td>{item.today}</td>
                </tr>
              ))}
              {departments.length === 0 && <tr><td colSpan={3}>No student departments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <section className={"card cabecs-home-card"}>
        <h2 className={"card-header"}>
          <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
            <path d={"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"} />
          </svg>
          {" Recent Attendance"}
        </h2>
        <div className={"card-body table-responsive"}>
          <table className={"table"}>
            <thead>
              <tr>
                <th scope={"col"}>{"Student ID"}</th>
                <th scope={"col"}>{"Name"}</th>
                <th scope={"col"}>{"Department"}</th>
                <th scope={"col"}>{"Event"}</th>
                <th scope={"col"}>{"Status"}</th>
              </tr>
            </thead>
            <tbody id={"recentActivity"}>
              <tr>
                <td colSpan={5}>{"Loading attendance?"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <div className={"row"}>
        <div className={"col-xl-6 col-lg-6"}>
          <div className={"card shadow mb-4"}>
            <div className={"card-header py-3"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Attended Events By Department"}</h6>
            </div>
            <div className={"card-body"}>
              <canvas id={"deptBreakdownChartDashboard"} style={{"maxHeight":"280px"}} />
            </div>
          </div>
        </div>
        <div className={"col-xl-6 col-lg-6"}>
          <div className={"card shadow mb-4"}>
            <div className={"card-header py-3"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Attended Events By Year Level"}</h6>
            </div>
            <div className={"card-body"}>
              <canvas id={"yearBreakdownChartDashboard"} style={{"maxHeight":"280px"}} />
            </div>
          </div>
        </div>
      </div>
      <div className={"row"}>
        <div className={"col-xl-6 col-lg-6"}>
          <div className={"card shadow mb-4"}>
            <div className={"card-header py-3 d-flex justify-content-between align-items-center"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Upcoming Events"}</h6>
              <small className={"text-muted"}>{"Next 5"}</small>
            </div>
            <div className={"card-body"}>
              <div id={"upcomingEventsList"}>
                <div className={"text-center text-muted"}>
                  <i className={"fas fa-spinner fa-spin"} />
                  {" Loading..."}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className={"col-xl-6 col-lg-6"}>
          <div className={"card shadow mb-4"}>
            <div className={"card-header py-3 d-flex justify-content-between align-items-center"}>
              <h6 className={"m-0 font-weight-bold text-primary"}>{"Attendance by recent event"}</h6>
              <small className={"text-muted"}>{"Ongoing and last 5 completed"}</small>
            </div>
            <div className={"card-body"}>
              <div id={"recentAttendanceSummary"}>
                <div className={"text-center text-muted"}>
                  <i className={"fas fa-spinner fa-spin"} />
                  {" Loading..."}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
