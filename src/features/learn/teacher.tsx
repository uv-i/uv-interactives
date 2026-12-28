'use client';

import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { GraduationCap } from 'lucide-react';
import { useMounted } from '@/features/learn/progress';

/** Teacher view — one switch reveals every instructor note. Persisted. */
interface TeacherState {
  teacher: boolean;
  toggle: () => void;
}

export const useTeacher = create<TeacherState>()(
  persist(
    (set) => ({ teacher: false, toggle: () => set((s) => ({ teacher: !s.teacher })) }),
    { name: 'uvi_teacher_view' },
  ),
);

export function TeacherToggle() {
  const mounted = useMounted();
  const teacher = useTeacher((s) => s.teacher);
  const toggle = useTeacher((s) => s.toggle);

  // CSS hook: html[data-teacher='1'] shows .instructor-notes
  useEffect(() => {
    document.documentElement.dataset.teacher = teacher ? '1' : '0';
  }, [teacher]);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={mounted ? teacher : false}
      aria-label="Teacher notes"
      className={`pill shrink-0 ${mounted && teacher ? 'btn-gold' : ''}`}
    >
      <GraduationCap />
      <span className="hidden sm:inline">Teacher notes</span>
    </button>
  );
}
