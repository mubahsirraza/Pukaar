
import { apiRequest } from '../api/apiClient';

export interface CitizenReport {
  id: string;
  trackingCode: string;
  description: string;
  imageUrl: string | null;
  latitude: number;
  longitude: number;
  locationAddress: string | null;
  status: string;
  createdAt: string;
  category: {
    name: string;
  } | null;
  department: {
    name: string;
  } | null;
  classificationSource?: 'ADMIN_VERIFIED' | 'AI_SUGGESTED' | 'PENDING';
classificationVerified?: boolean;

departmentAssignmentStatus?:
  | 'VERIFIED'
  | 'SUGGESTED'
  | 'NO_ROUTING_RULE'
  | 'AMBIGUOUS_ROUTING'
  | 'CATEGORY_NOT_CONFIGURED'
  | 'NO_CATEGORY_MATCH'
  | 'PENDING';
}

interface MyReportsResponse {
  success: boolean;
  count: number;
  reports: CitizenReport[];
}

interface UnreadNotificationsResponse {
  success: boolean;
  unreadCount: number;
}

export interface PublicStatistics {
  totalVerified: number;
  open: number;
  inProgress: number;
  resolved: number;
  resolutionRate: number;
}

interface PublicStatisticsResponse {
  success: boolean;
  statistics: PublicStatistics;
}

export interface CitizenHomeData {
  reports: CitizenReport[];
  unreadCount: number;
  statistics: PublicStatistics;
}

export const homeService = {
  async getMyReports(): Promise<CitizenReport[]> {
    const response = await apiRequest<MyReportsResponse>(
      '/reports/my-reports',
      { authenticated: true }
    );

    return response.reports ?? [];
  },

  async getUnreadNotificationCount(): Promise<number> {
    const response =
      await apiRequest<UnreadNotificationsResponse>(
        '/notifications/unread-count',
        { authenticated: true }
      );

    return response.unreadCount ?? 0;
  },

  async getPublicStatistics(): Promise<PublicStatistics> {
    const response =
      await apiRequest<PublicStatisticsResponse>(
        '/public/stats'
      );

    return response.statistics;
  },

  async getHomeData(): Promise<CitizenHomeData> {
    const [reports, unreadCount, statistics] =
      await Promise.all([
        this.getMyReports(),
        this.getUnreadNotificationCount(),
        this.getPublicStatistics(),
      ]);

    return {
      reports,
      unreadCount,
      statistics,
    };
  },
};
