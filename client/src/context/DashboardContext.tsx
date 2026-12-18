import { createContext, useContext, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export interface DashboardLocation {
  _id: string;
  name: string;
  slug: string;
  address: string;
  city?: string;
  isPrimary?: boolean;
  isActive?: boolean;
}

interface DashboardContextValue {
  selectedLocationId: string;
  setSelectedLocationId: (id: string) => void;
  locations: DashboardLocation[];
}

const DashboardContext = createContext<DashboardContextValue>({
  selectedLocationId: 'all',
  setSelectedLocationId: () => {},
  locations: [],
});

export function DashboardProvider({ children }: { children: ReactNode }) {
  const [selectedLocationId, setSelectedLocationId] = useState<string>('all');

  const { data: locations = [] } = useQuery({
    queryKey: ['dashboard-locations'],
    queryFn: () => apiRequest<DashboardLocation[]>('/locations'),
  });

  return (
    <DashboardContext.Provider value={{ selectedLocationId, setSelectedLocationId, locations }}>
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  return useContext(DashboardContext);
}
