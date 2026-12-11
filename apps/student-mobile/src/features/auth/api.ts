import { apiRequest } from '../../lib/api-client';

export interface ProfileDto {
  userName?: string;
  email?: string;
  name?: string;
  surname?: string;
  phoneNumber?: string;
}

export function getMyProfile() {
  return apiRequest<ProfileDto>('/api/account/my-profile', { method: 'GET' });
}
