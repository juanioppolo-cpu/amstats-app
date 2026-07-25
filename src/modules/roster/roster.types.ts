export interface Player {
  id: string;
  organizationId: string;
  fullName: string;
  dateOfBirth: string | null;
  sport: 'rugby' | 'hockey';
  position: string | null;
  active: boolean;
}

export interface Team {
  id: string;
  organizationId: string;
  name: string;
  sport: 'rugby' | 'hockey';
  category: string | null;
  active: boolean;
}
