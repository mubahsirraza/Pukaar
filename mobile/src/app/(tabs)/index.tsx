
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { useLanguage } from '../../context/LanguageContext';
import { authService, type AuthUser } from '../../services/auth/authService';
import {
  homeService,
  type CitizenReport,
  type CitizenHomeData,
} from '../../services/home/homeService';

export default function CitizenHomeScreen() {
  const { isRTL, fontFamily, t } = useLanguage();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [dashboard, setDashboard] = useState<CitizenHomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const textFont = isRTL ? fontFamily : fonts.regular;
  const mediumFont = isRTL ? fontFamily : fonts.medium;
  const boldFont = isRTL ? fontFamily : fonts.bold;

  const loadDashboard = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError('');

    try {
      const currentUser = await authService.getMe();

      if (currentUser.role !== 'CITIZEN' || !currentUser.isActive) {
        await authService.logout();
        router.replace('/(auth)/login');
        return;
      }

      const homeData = await homeService.getHomeData();

      setUser(currentUser);
      setDashboard(homeData);
    } catch {
      setError(t.home.loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [t.home.loadError]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleLogout = async () => {
    await authService.logout();
    router.replace('/(auth)/login');
  };

 const handleReportIssue = () => {
  router.push('/report-issue');
};
  const getStatusLabel = (status: string) => {
    const labels: Record<string, string> = {
      SUBMITTED: t.home.submitted,
      AI_PROCESSING: t.home.aiProcessing,
      PENDING_VERIFICATION: t.home.pending,
      VERIFIED_AND_ASSIGNED: t.home.verified,
      IN_PROGRESS: t.home.inProgress,
      RESOLVED: t.home.resolved,
      REJECTED: t.home.rejected,
      DUPLICATE: t.home.duplicate,
    };

    return labels[status] || t.home.unknown;
  };

  const getStatusColor = (status: string) => {
    if (status === 'RESOLVED') return colors.success;

    if (status === 'REJECTED' || status === 'DUPLICATE') {
      return colors.error;
    }

    if (status === 'IN_PROGRESS') return colors.info;

    return colors.warning;
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString(
      isRTL ? 'ur-PK' : 'en-PK',
      {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }
    );
  };

  const reports = dashboard?.reports ?? [];

  const openCount = reports.filter(
    (report) =>
      !['RESOLVED', 'REJECTED', 'DUPLICATE', 'IN_PROGRESS'].includes(
        report.status
      )
  ).length;

  const inProgressCount = reports.filter(
    (report) => report.status === 'IN_PROGRESS'
  ).length;

  const resolvedCount = reports.filter(
    (report) => report.status === 'RESOLVED'
  ).length;

  if (loading && !dashboard) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.primary} />

        <Text style={[styles.loadingText, { fontFamily: textFont }]}>
          {t.home.loading}
        </Text>
      </SafeAreaView>
    );
  }

  if (error && !dashboard) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <Text style={[styles.errorTitle, { fontFamily: boldFont }]}>
          {t.common.error}
        </Text>

        <Text style={[styles.errorMessage, { fontFamily: textFont }]}>
          {error}
        </Text>

        <Pressable
          style={styles.retryButton}
          onPress={() => void loadDashboard()}
        >
          <Text style={[styles.retryText, { fontFamily: boldFont }]}>
            {t.home.retry}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const recentReports = reports.slice(0, 4);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadDashboard(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.container}>

          {/* HEADER */}
          <View style={[styles.header, isRTL && styles.rowRTL]}>
            <Image
              source={require('../../../assets/images/pukaar-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />

            <Pressable
              onPress={() => void handleLogout()}
              style={styles.logoutButton}
            >
              <Text style={[styles.logoutText, { fontFamily: mediumFont }]}>
                {t.home.logout}
              </Text>
            </Pressable>
          </View>

          {/* WELCOME */}
          <View style={styles.welcomeSection}>
            <Text
              style={[
                styles.greeting,
                {
                  fontFamily: textFont,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            >
              {t.home.greeting},
            </Text>

            <Text
              style={[
                styles.userName,
                {
                  fontFamily: boldFont,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            >
              {user?.name || 'Citizen'}
            </Text>

            <Text
              style={[
                styles.welcomeDescription,
                {
                  fontFamily: textFont,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            >
              {t.home.welcome}
            </Text>
          </View>

          {/* REPORT AN ISSUE CTA */}
          <Pressable
            style={[styles.reportIssueButton, isRTL && styles.rowRTL]}
            onPress={handleReportIssue}
          >
            <View style={styles.reportIssueIcon}>
              <Text style={styles.reportIssueIconText}>＋</Text>
            </View>

            <View style={styles.reportIssueContent}>
              <Text
                style={[
                  styles.reportIssueTitle,
                  {
                    fontFamily: boldFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {t.home.reportIssue}
              </Text>

              <Text
                style={[
                  styles.reportIssueSubtitle,
                  {
                    fontFamily: textFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {isRTL
                  ? 'اپنے علاقے کا مسئلہ ہمیں بتائیں'
                  : 'Help improve your community'}
              </Text>
            </View>

            <Text style={styles.reportIssueArrow}>
              {isRTL ? '←' : '→'}
            </Text>
          </Pressable>

          {/* NOTIFICATION SUMMARY */}
          <View
            style={[
              styles.notificationCard,
              isRTL && styles.rowRTL,
            ]}
          >
            <View style={styles.notificationIcon}>
              <Text style={styles.notificationIconText}>♧</Text>
            </View>

            <View style={styles.notificationContent}>
              <Text
                style={[
                  styles.notificationTitle,
                  {
                    fontFamily: boldFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {t.home.notifications}
              </Text>

              <Text
                style={[
                  styles.notificationDescription,
                  {
                    fontFamily: textFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {dashboard?.unreadCount ?? 0} {t.home.unread}
              </Text>
            </View>

            {(dashboard?.unreadCount ?? 0) > 0 && (
              <View style={styles.notificationBadge}>
                <Text style={styles.notificationBadgeText}>
                  {dashboard?.unreadCount}
                </Text>
              </View>
            )}
          </View>

          {/* REPORT OVERVIEW */}
          <View style={styles.sectionHeader}>
            <Text
              style={[
                styles.sectionTitle,
                {
                  fontFamily: boldFont,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            >
              {t.home.overview}
            </Text>
          </View>

          <View style={styles.totalCard}>
            <View style={styles.totalCardTop}>
              <Text style={[styles.totalLabel, { fontFamily: mediumFont }]}>
                {t.home.totalReports}
              </Text>

              <Text style={styles.totalSymbol}>▤</Text>
            </View>

            <Text style={styles.totalNumber}>{reports.length}</Text>

            <Text style={[styles.totalCaption, { fontFamily: textFont }]}>
              {t.home.recentReports}
            </Text>
          </View>

          {/* REPORT STATISTICS */}
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View
                style={[
                  styles.statDot,
                  { backgroundColor: colors.warning },
                ]}
              />

              <Text style={[styles.statNumber, { color: colors.warning }]}>
                {openCount}
              </Text>

              <Text
                style={[
                  styles.statLabel,
                  { fontFamily: mediumFont, textAlign: 'center' },
                ]}
              >
                {t.home.openReports}
              </Text>
            </View>

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statDot,
                  { backgroundColor: colors.info },
                ]}
              />

              <Text style={[styles.statNumber, { color: colors.info }]}>
                {inProgressCount}
              </Text>

              <Text
                style={[
                  styles.statLabel,
                  { fontFamily: mediumFont, textAlign: 'center' },
                ]}
              >
                {t.home.inProgress}
              </Text>
            </View>

            <View style={styles.statCard}>
              <View
                style={[
                  styles.statDot,
                  { backgroundColor: colors.success },
                ]}
              />

              <Text style={[styles.statNumber, { color: colors.success }]}>
                {resolvedCount}
              </Text>

              <Text
                style={[
                  styles.statLabel,
                  { fontFamily: mediumFont, textAlign: 'center' },
                ]}
              >
                {t.home.resolved}
              </Text>
            </View>
          </View>

         {/* RECENT REPORTS HEADER */}
<View
  style={[
    styles.sectionHeader,
    isRTL && styles.rowRTL,
  ]}
>
  <Text
    style={[
      styles.sectionTitle,
      {
        fontFamily: boldFont,
        textAlign: isRTL ? 'right' : 'left',
      },
    ]}
  >
    {t.home.recentReports}
  </Text>

  <Pressable
    onPress={() => router.push('/my-reports')}
    style={styles.viewAllButton}
  >
    <Text style={[styles.viewAllText, { fontFamily: mediumFont }]}>
      {t.home.viewAll}
    </Text>
  </Pressable>
</View>
          {/* EMPTY STATE */}
          {recentReports.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>⌁</Text>

              <Text
                style={[
                  styles.emptyTitle,
                  { fontFamily: boldFont, textAlign: 'center' },
                ]}
              >
                {t.home.noReports}
              </Text>

              <Text
                style={[
                  styles.emptyDescription,
                  { fontFamily: textFont, textAlign: 'center' },
                ]}
              >
                {t.home.noReportsDescription}
              </Text>

              <Pressable
                style={styles.emptyReportButton}
                onPress={handleReportIssue}
              >
                <Text
                  style={[
                    styles.emptyReportButtonText,
                    { fontFamily: boldFont },
                  ]}
                >
                  + {t.home.reportIssue}
                </Text>
              </Pressable>
            </View>
          ) : (
            recentReports.map((report: CitizenReport) => (
              <View key={report.id} style={styles.reportCard}>
                <View
                  style={[
                    styles.reportTop,
                    isRTL && styles.rowRTL,
                  ]}
                >
                  <Text
                    style={[
                      styles.trackingCode,
                      { fontFamily: boldFont },
                    ]}
                  >
                    {report.trackingCode}
                  </Text>

                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor:
                          `${getStatusColor(report.status)}18`,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        {
                          color: getStatusColor(report.status),
                          fontFamily: mediumFont,
                        },
                      ]}
                    >
                      {getStatusLabel(report.status)}
                    </Text>
                  </View>
                </View>

                <Text
                  numberOfLines={2}
                  style={[
                    styles.reportDescription,
                    {
                      fontFamily: mediumFont,
                      textAlign: isRTL ? 'right' : 'left',
                    },
                  ]}
                >
                  {report.description}
                </Text>

                <View
                  style={[
                    styles.reportBottom,
                    isRTL && styles.rowRTL,
                  ]}
                >
                  <Text
                    style={[
                      styles.reportCategory,
                      { fontFamily: textFont },
                    ]}
                  >
                    {report.category?.name || '—'}
                  </Text>

                  <Text
                    style={[
                      styles.reportDate,
                      { fontFamily: textFont },
                    ]}
                  >
                    {formatDate(report.createdAt)}
                  </Text>
                </View>
              </View>
            ))
          )}

          {/* FOOTER */}
          <View style={styles.footer}>
            <Text style={styles.footerBrand}>PUKAAR</Text>

            <Text style={[styles.footerText, { fontFamily: textFont }]}>
              {isRTL ? 'آپ کا شہر، آپ کی آواز' : 'YOUR CITY. YOUR VOICE.'}
            </Text>
          </View>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },

  scrollContent: {
    flexGrow: 1,
    paddingBottom: 30,
  },

  container: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingTop: 15,
  },

  loadingScreen: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },

  loadingText: {
    marginTop: 16,
    color: colors.textSecondary,
    fontSize: 14,
  },

  errorTitle: {
    color: colors.text,
    fontSize: 21,
    marginBottom: 10,
  },

  errorMessage: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 14,
    lineHeight: 24,
  },

  retryButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 30,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 22,
  },

  retryText: {
    color: colors.textInverse,
    fontSize: 14,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 88,
    marginBottom: 30,
  },

  logo: {
    width: 108,
    height: 84,
    flexShrink: 0,
  },

  rowRTL: {
    flexDirection: 'row-reverse',
  },

  logoutButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },

  logoutText: {
    fontSize: 11,
    color: colors.primary,
  },

  welcomeSection: {
    marginBottom: 22,
  },

  greeting: {
    fontSize: 15,
    color: colors.textSecondary,
  },

  userName: {
    fontSize: 28,
    color: colors.primary,
    marginTop: 3,
  },

  welcomeDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 7,
  },

  // Report issue button
  reportIssueButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 17,
    marginBottom: 20,
    gap: 13,
    minHeight: 88,
  },

  reportIssueIcon: {
    width: 47,
    height: 47,
    borderRadius: 15,
    backgroundColor: '#FFFFFF20',
    alignItems: 'center',
    justifyContent: 'center',
  },

  reportIssueIconText: {
    fontSize: 32,
    lineHeight: 36,
    color: colors.textInverse,
  },

  reportIssueContent: {
    flex: 1,
    gap: 5,
  },

  reportIssueTitle: {
    color: colors.textInverse,
    fontSize: 15,
  },

  reportIssueSubtitle: {
    color: '#E0EDE4',
    fontSize: 11,
  },

  reportIssueArrow: {
    color: colors.textInverse,
    fontSize: 25,
    paddingHorizontal: 4,
  },

  notificationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    padding: 15,
    marginBottom: 28,
    gap: 13,
  },

  notificationIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.warningBackground,
    justifyContent: 'center',
    alignItems: 'center',
  },

  notificationIconText: {
    fontSize: 23,
    color: colors.primary,
  },

  notificationContent: {
    flex: 1,
  },

  notificationTitle: {
    color: colors.text,
    fontSize: 13,
  },

  notificationDescription: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 4,
  },

  notificationBadge: {
    minWidth: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },

  notificationBadgeText: {
    color: colors.textInverse,
    fontFamily: fonts.bold,
    fontSize: 11,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: 17,
    color: colors.text,
  },

  totalCard: {
    backgroundColor: colors.primary,
    borderRadius: 19,
    padding: 21,
    marginBottom: 13,
  },

  totalCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  totalLabel: {
    color: '#E6F1E9',
    fontSize: 12,
  },

  totalSymbol: {
    color: '#F0D78A',
    fontSize: 23,
  },

  totalNumber: {
    color: colors.textInverse,
    fontFamily: fonts.extraBold,
    fontSize: 43,
    marginTop: 12,
  },

  totalCaption: {
    color: '#D7E6DC',
    fontSize: 11,
    marginTop: 3,
  },

  statsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 30,
  },

  statCard: {
    flex: 1,
    minHeight: 112,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },

  statDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginBottom: 8,
  },

  statNumber: {
    fontFamily: fonts.extraBold,
    fontSize: 24,
  },

  statLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    marginTop: 5,
  },

  viewAllButton: {
  paddingHorizontal: 12,
  paddingVertical: 7,
  borderRadius: 10,
  backgroundColor: colors.successBackground,
},

viewAllText: {
  color: colors.primary,
  fontSize: 12,
},
  reportCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 11,
  },

  reportTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },

  trackingCode: {
    color: colors.primary,
    fontSize: 11,
  },

  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 5,
    maxWidth: '65%',
  },

  statusText: {
    fontSize: 9,
  },

  reportDescription: {
    fontSize: 13,
    lineHeight: 21,
    color: colors.text,
    marginTop: 13,
  },

  reportBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 13,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 8,
  },

  reportCategory: {
    fontSize: 10,
    color: colors.secondary,
  },

  reportDate: {
    fontSize: 10,
    color: colors.textSecondary,
  },

  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    padding: 27,
    alignItems: 'center',
  },

  emptyIcon: {
    fontSize: 34,
    color: colors.secondary,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 15,
    color: colors.text,
  },

  emptyDescription: {
    fontSize: 12,
    lineHeight: 22,
    color: colors.textSecondary,
    marginTop: 8,
  },

  emptyReportButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 19,
  },

  emptyReportButtonText: {
    color: colors.textInverse,
    fontSize: 12,
  },

  footer: {
    alignItems: 'center',
    marginTop: 32,
    paddingVertical: 15,
  },

  footerBrand: {
    fontFamily: fonts.extraBold,
    fontSize: 12,
    letterSpacing: 3,
    color: colors.primary,
  },

  footerText: {
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 1.5,
    color: colors.textSecondary,
    marginTop: 5,
  },
});
