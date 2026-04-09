export type FurnitureType = 'desk' | 'board' | 'door' | 'teacher-desk' | 'window' | 'cupboard' | 'wall';

export interface Furniture {
  id: string;
  type: FurnitureType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  studentId?: string | null;
}

export interface ClassroomLayout {
  id: string;
  name: string;
  teacherName?: string;
  furniture: Furniture[];
}

export interface Student {
  id: string;
  name: string;
}

export interface Classroom {
  id: string;
  title: string;
  students: Student[];
}

export interface SeatingPlan {
  id: string;
  layoutId: string;
  classId: string;
  assignments: Record<string, string>; // furnitureId -> studentId
}
