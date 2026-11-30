'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Dialog } from '@/components/common';
import { courseOptions, departmentForCourse, departments } from '@/lib/student-options';

const departmentLogos: Record<string, string> = {
  CABECS: '/cabecs.jpg',
  CLASE: '/clase.jpg',
  CHAP: '/chap.jpg',
  COE: '/coe.jpg',
};

const courseGroups = departments.map(department => ({
  department,
  courses: courseOptions.filter(course => departmentForCourse(course.value) === department),
})).filter(group => group.courses.length);

export function DepartmentLogo({ department }: { department: string }) {
  const src = departmentLogos[department];
  return src ? <Image className="scan-department-logo" src={src} alt="" width={26} height={26} /> : null;
}

export function AttendanceCoursePicker({ value, onSelect, onClose }: {
  value: string;
  onSelect: (course: string) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim().toLowerCase();
  const groups = courseGroups.map(group => ({
    ...group,
    courses: group.department.toLowerCase().includes(term) ? group.courses
      : group.courses.filter(course => course.text.toLowerCase().includes(term)),
  })).filter(group => group.courses.length);

  return <Dialog title="Select course" onClose={onClose}>
    <div className="scan-picker-dialog scan-course-picker">
      <label className="field">Search courses
        <input value={search} onChange={event => setSearch(event.target.value)} type="search" placeholder="Course or department" />
      </label>
      <div className="scan-course-groups">
        {groups.map(group => <section key={group.department} className="scan-course-group">
          <h3><DepartmentLogo department={group.department} />{group.department}</h3>
          <div className="scan-picker-options">
            {group.courses.map(course => <button key={course.value} type="button" className="secondary"
              aria-pressed={value === course.value} onClick={() => onSelect(course.value)}>{course.text}</button>)}
          </div>
        </section>)}
        {!groups.length && <p className="muted" role="status">No matching courses.</p>}
      </div>
    </div>
  </Dialog>;
}
