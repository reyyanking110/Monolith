import { apiRequest } from './apiClient';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SessionMeta {
  id: string;
  rememberMe: boolean;
  expiresAt: string;
  createdAt: string;
  lastSeenAt: string;
}

export interface ApiSuccessResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface OutboxEmail {
  id: string;
  to: string;
  subject: string;
  actionUrl: string;
  kind: 'verification' | 'password_reset';
  sentAt: string;
}

export const authApi = {
  register(payload: { fullName: string; email: string; password: string }) {
    return apiRequest<
      ApiSuccessResponse<{
        user: UserProfile;
        requiresEmailVerification: boolean;
      }>
    >('/api/auth/register', { method: 'POST', body: payload });
  },

  login(payload: { email: string; password: string; rememberMe: boolean }) {
    return apiRequest<
      ApiSuccessResponse<{
        user: UserProfile;
        session: SessionMeta;
      }>
    >('/api/auth/login', { method: 'POST', body: payload });
  },

  logout() {
    return apiRequest<{ success: boolean; message: string }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  me() {
    return apiRequest<
      ApiSuccessResponse<{
        user: UserProfile;
        session: SessionMeta;
        activeSessionCount: number;
      }>
    >('/api/auth/me', { method: 'GET' });
  },

  forgotPassword(payload: { email: string }) {
    return apiRequest<{ success: boolean; message: string }>(
      '/api/auth/forgot-password',
      { method: 'POST', body: payload },
    );
  },

  resetPassword(payload: { token: string; newPassword: string }) {
    return apiRequest<{ success: boolean; message: string }>(
      '/api/auth/reset-password',
      { method: 'POST', body: payload },
    );
  },

  verifyEmail(payload: { token: string }) {
    return apiRequest<
      ApiSuccessResponse<{
        email: string;
        emailVerified: boolean;
      }>
    >('/api/auth/verify-email', { method: 'POST', body: payload });
  },

  resendVerification(payload: { email: string }) {
    return apiRequest<{ success: boolean; message: string }>(
      '/api/auth/resend-verification',
      { method: 'POST', body: payload },
    );
  },

  getDevOutbox(email?: string) {
    const query = email ? `?email=${encodeURIComponent(email)}` : '';
    return apiRequest<
      ApiSuccessResponse<{
        mode: string;
        messages: OutboxEmail[];
      }>
    >(`/api/auth/dev/outbox${query}`, { method: 'GET' });
  },
};
