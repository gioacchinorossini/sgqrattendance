'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { api } from '@/lib/client';

export function AdminFrame({ username, children }: { username: string; children: ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  async function logout() {
    if (!window.confirm('Are you sure you want to logout?')) return;
    try {
      await api('logout', {});
      window.location.replace('/admin/login');
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Logout failed.');
    }
  }

  return <>
    <div id={"notificationContainer"} className={"notification-container"} />
    <header className={"cabecs-topbar"}>
      <div className={"cabecs-header-start"}>
        <button type={"button"} id={"sidebarCollapse"} className={"cabecs-menu"} aria-label={"Toggle navigation"} aria-controls={"sidebar"} aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
          <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
            <path d={"M4 5h16"} />
            <path d={"M4 12h16"} />
            <path d={"M4 19h16"} />
          </svg>
        </button>
        <div className={"cabecs-brand"}>
          <span className={"cabecs-logo"}>
            <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
              <rect width={"8"} height={"4"} x={"8"} y={"2"} rx={"1"} ry={"1"} />
              <path d={"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"} />
              <path d={"m9 14 2 2 4-4"} />
            </svg>
          </span>
          <span>{"CABECS Attendance"}</span>
        </div>
      </div>
      <div className={"cabecs-header-end"}>
        <span className={"cabecs-year"}>{"S.Y. 2026-2027"}</span>
        <div className={"dropdown"}>
          <button className={"btn btn-outline-secondary dropdown-toggle"} type={"button"} id={"userDropdown"} data-bs-toggle={"dropdown"}>
            <i className={"fas fa-user"} />
            {username}
          </button>
          <ul className={"dropdown-menu"}>
            <li>
              <button type="button" className="dropdown-item" data-action="logout" onClick={logout}>
                <i className={"fas fa-sign-out-alt"} />
                {" Logout"}
              </button>
            </li>
          </ul>
        </div>
      </div>
    </header>
    <div className={"wrapper"}>
      <nav id={"sidebar"} className={collapsed ? "sidebar collapsed" : "sidebar"}>
        <Link href="/admin/qr-scanner" prefetch={false} className="cabecs-quick" data-quick-section="qr-scanner" aria-label="Record attendance">
          <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
            <path d={"M3 7V5a2 2 0 0 1 2-2h2"} />
            <path d={"M17 3h2a2 2 0 0 1 2 2v2"} />
            <path d={"M21 17v2a2 2 0 0 1-2 2h-2"} />
            <path d={"M7 21H5a2 2 0 0 1-2-2v-2"} />
            <path d={"M7 12h10"} />
          </svg>
          <span>Record Attendance</span>
        </Link>
        <ul className={"list-unstyled components"}>
          <li className={path === "/admin" ? "active" : undefined}>
            <Link href="/admin" prefetch={false} data-section="dashboard" aria-current={path === "/admin" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <rect width={"7"} height={"9"} x={"3"} y={"3"} rx={"1"} />
                <rect width={"7"} height={"5"} x={"14"} y={"3"} rx={"1"} />
                <rect width={"7"} height={"9"} x={"14"} y={"12"} rx={"1"} />
                <rect width={"7"} height={"5"} x={"3"} y={"16"} rx={"1"} />
              </svg>
              <span>{"Dashboard"}</span>
            </Link>
          </li>
          <li className={path === "/admin/events" ? "active" : undefined}>
            <Link href="/admin/events" prefetch={false} data-section="events" aria-current={path === "/admin/events" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M8 2v3"} />
                <path d={"M16 2v3"} />
                <rect x={"3"} y={"3"} width={"18"} height={"18"} rx={"2"} />
                <path d={"M3 9h18"} />
                <path d={"M8 13h.01"} />
                <path d={"M12 13h.01"} />
                <path d={"M16 13h.01"} />
                <path d={"M8 17h.01"} />
                <path d={"M12 17h.01"} />
                <path d={"M16 17h.01"} />
              </svg>
              <span>{"Manage Events"}</span>
            </Link>
          </li>
          <li className={path === "/admin/attendance" ? "active" : undefined}>
            <Link href="/admin/attendance" prefetch={false} data-section="attendance" aria-current={path === "/admin/attendance" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <rect width={"8"} height={"4"} x={"8"} y={"2"} rx={"1"} ry={"1"} />
                <path d={"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"} />
                <path d={"M12 11h4"} />
                <path d={"M12 16h4"} />
                <path d={"M8 11h.01"} />
                <path d={"M8 16h.01"} />
              </svg>
              <span>{"Attendance"}</span>
            </Link>
          </li>
          <li className={path === "/admin/locations" ? "active" : undefined}>
            <Link href="/admin/locations" prefetch={false} data-section="locations" aria-current={path === "/admin/locations" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"} />
                <circle cx={"12"} cy={"10"} r={"3"} />
              </svg>
              <span>{"Locations"}</span>
            </Link>
          </li>
          <li className={path === "/admin/organizers" ? "active" : undefined}>
            <Link href="/admin/organizers" prefetch={false} data-section="organizers" aria-current={path === "/admin/organizers" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M10 12h4"} />
                <path d={"M10 8h4"} />
                <path d={"M14 21v-3a2 2 0 0 0-4 0v3"} />
                <path d={"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"} />
                <path d={"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"} />
              </svg>
              <span>{"Organizers"}</span>
            </Link>
          </li>
          <li className={path === "/admin/students" ? "active" : undefined}>
            <Link href="/admin/students" prefetch={false} data-section="users" aria-current={path === "/admin/students" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"m16 11 2 2 4-4"} />
                <path d={"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"} />
                <circle cx={"9"} cy={"7"} r={"4"} />
              </svg>
              <span>{"Students"}</span>
            </Link>
          </li>
          <li className={path === "/admin/surveys" ? "active" : undefined}>
            <Link href="/admin/surveys" prefetch={false} data-section="surveys" aria-current={path === "/admin/surveys" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M16 4h2a2 2 0 0 1 2 2v2"} />
                <path d={"M21.34 15.664a1 1 0 1 0-3.004-3.004l-5.01 5.012a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506z"} />
                <path d={"M8 22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"} />
                <rect x={"8"} y={"2"} width={"8"} height={"4"} rx={"1"} />
              </svg>
              <span>{"Surveys"}</span>
            </Link>
          </li>
          <li className={path === "/admin/qr-scanner" ? "active" : undefined}>
            <Link href="/admin/qr-scanner" prefetch={false} data-section="qr-scanner" aria-current={path === "/admin/qr-scanner" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <rect width={"5"} height={"5"} x={"3"} y={"3"} rx={"1"} />
                <rect width={"5"} height={"5"} x={"16"} y={"3"} rx={"1"} />
                <rect width={"5"} height={"5"} x={"3"} y={"16"} rx={"1"} />
                <path d={"M21 16h-3a2 2 0 0 0-2 2v3"} />
                <path d={"M21 21v.01"} />
                <path d={"M12 7v3a2 2 0 0 1-2 2H7"} />
                <path d={"M3 12h.01"} />
                <path d={"M12 3h.01"} />
                <path d={"M12 16v.01"} />
                <path d={"M16 12h1"} />
                <path d={"M21 12v.01"} />
                <path d={"M12 21v-1"} />
              </svg>
              <span>{"QR Scanner"}</span>
            </Link>
          </li>
          <li className={path === "/admin/rfid-scanner" ? "active" : undefined}>
            <Link href="/admin/rfid-scanner" prefetch={false} data-section="rfid-scanner" aria-current={path === "/admin/rfid-scanner" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <rect width={"20"} height={"14"} x={"2"} y={"5"} rx={"2"} />
                <line x1={"2"} x2={"22"} y1={"10"} y2={"10"} />
              </svg>
              <span>{"RFID Scanner"}</span>
            </Link>
          </li>
          <li className={path === "/admin/reports" ? "active" : undefined}>
            <Link href="/admin/reports" prefetch={false} data-section="reports" aria-current={path === "/admin/reports" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M5 21v-6"} />
                <path d={"M12 21V9"} />
                <path d={"M19 21V3"} />
              </svg>
              <span>{"Reports"}</span>
            </Link>
          </li>
          <li className={path === "/admin/settings" ? "active" : undefined}>
            <Link href="/admin/settings" prefetch={false} data-section="settings" aria-current={path === "/admin/settings" ? "page" : undefined}>
              <svg className={"cabecs-icon"} width={"20"} height={"20"} viewBox={"0 0 24 24"} fill={"none"} stroke={"currentColor"} strokeWidth={"2"} strokeLinecap={"round"} strokeLinejoin={"round"} aria-hidden={"true"}>
                <path d={"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"} />
                <circle cx={"12"} cy={"12"} r={"3"} />
              </svg>
              <span>{"Settings"}</span>
            </Link>
          </li>
        </ul>
      </nav>
      <main id={"content"}>
        {children}
      </main>
    </div>
  </>;
}
