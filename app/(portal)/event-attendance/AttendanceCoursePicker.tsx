'use client';

import { Dialog } from '@/components/common';
import { empires } from '@/lib/student-options';

export function AttendanceCoursePicker({ value, onSelect, onClose }: {
  value: string;
  onSelect: (empire: string) => void;
  onClose: () => void;
}) {
  return <Dialog title="Select empire" onClose={onClose}>
    <div className="scan-picker-dialog scan-picker-options">
      {empires.map(empire => (
        <button
          key={empire}
          type="button"
          className="secondary"
          aria-pressed={value === empire}
          onClick={() => onSelect(empire)}
        >
          {empire}
        </button>
      ))}
    </div>
  </Dialog>;
}
