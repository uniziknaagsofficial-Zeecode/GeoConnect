import { useQuery } from '@tanstack/react-query';
import type { SiteSettings } from '../../../shared/types';
import { api, keys } from './api';

const FALLBACK: SiteSettings = {
  universityName: '',
  departmentName: 'Department of Geophysics',
  contactEmail: '',
  contactPhone: '',
  officeAddress: '',
  officeHours: '',
};

/** Department name and contact details, editable by admins. */
export function useSite(): SiteSettings {
  const { data } = useQuery({ queryKey: keys.site, queryFn: api.site, staleTime: 5 * 60_000 });
  return data ?? FALLBACK;
}
