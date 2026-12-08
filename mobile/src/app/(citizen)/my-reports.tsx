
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
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/auth/authService';
import {
  homeService,
  type CitizenReport,
} from '../../services/home/homeService';

type ReportClassification = CitizenReport & {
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
};

export default function MyReportsScreen() {
  const { isRTL, fontFamily, t } = useLanguage();

  const [reports, setReports] = useState<CitizenReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const textFont = isRTL ? fontFamily : fonts.regular;
  const mediumFont = isRTL ? fontFamily : fonts.medium;
  const boldFont = isRTL ? fontFamily : fonts.bold;

  const loadReports = useCallback(
    async (refresh = false) => {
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

        const result = await homeService.getMyReports();
        setReports(result);
      } catch {
        setError(t.home.loadError);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [t.home.loadError]
  );

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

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
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return '—';
    }

    return parsedDate.toLocaleDateString(isRTL ? 'ur-PK' : 'en-PK', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getCategoryName = (
    report: ReportClassification
  ): string | null => {
    const category = report.category as
      | { name?: string }
      | string
      | null
      | undefined;

    if (typeof category === 'string') {
      return category.trim() || null;
    }

    return category?.name?.trim() || null;
  };

  const getDepartmentName = (
    report: ReportClassification
  ): string | null => {
    const department = report.department as
      | { name?: string }
      | string
      | null
      | undefined;

    if (typeof department === 'string') {
      return department.trim() || null;
    }

    return department?.name?.trim() || null;
  };

  const isAISuggested = (report: ReportClassification) =>
    report.classificationSource === 'AI_SUGGESTED' ||
    report.classificationVerified === false;

  const getDepartmentDisplay = (report: ReportClassification) => {
    const name = getDepartmentName(report);

    if (name) return name;

    switch (report.departmentAssignmentStatus) {
      case 'NO_ROUTING_RULE':
        return isRTL
          ? 'محکمہ مقرر کرنے کا عمل جاری ہے'
          : 'Department assignment pending';

      case 'AMBIGUOUS_ROUTING':
        return isRTL
          ? 'محکمہ کی تصدیق جاری ہے'
          : 'Department confirmation required';

      case 'CATEGORY_NOT_CONFIGURED':
      case 'NO_CATEGORY_MATCH':
        return isRTL
          ? 'زمرے کی تصدیق جاری ہے'
          : 'Category configuration pending';

      default:
        return isRTL
          ? 'محکمہ کی تصدیق جاری ہے'
          : 'Department pending confirmation';
    }
  };

  const getCategoryLabel = (report: ReportClassification) => {
    return isAISuggested(report)
      ? isRTL
        ? 'AI کی تجویز کردہ زمرہ'
        : 'AI SUGGESTED CATEGORY'
      : isRTL
        ? 'زمرہ'
        : 'CATEGORY';
  };

  const getDepartmentLabel = (report: ReportClassification) => {
    return isAISuggested(report) &&
      report.departmentAssignmentStatus === 'SUGGESTED'
      ? isRTL
        ? 'مجوزہ محکمہ'
        : 'SUGGESTED DEPARTMENT'
      : isRTL
        ? 'محکمہ'
        : 'DEPARTMENT';
  };

  const notAssignedText = isRTL
    ? 'ابھی مقرر نہیں کیا گیا'
    : 'Not assigned yet';

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.primary} />

        <Text style={[styles.loadingText, { fontFamily: textFont }]}>
          {t.home.loading}
        </Text>
      </SafeAreaView>
    );
  }

  if (error && reports.length === 0) {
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
          onPress={() => void loadReports()}
        >
          <Text style={[styles.retryText, { fontFamily: boldFont }]}>
            {t.home.retry}
          </Text>
        </Pressable>

        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={[styles.backButtonText, { fontFamily: mediumFont }]}>
            {t.navigation.home}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadReports(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.container}>
          {/* HEADER */}
          <View style={[styles.header, isRTL && styles.rowRTL]}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backIconButton}
              accessibilityRole="button"
              accessibilityLabel={t.navigation.home}
              hitSlop={8}
            >
              <Svg
                width={20}
                height={20}
                viewBox="0 0 24 24"
                style={styles.backArrow}
              >
                <Path
                  d={
                    isRTL
                      ? 'M5 12h14m-6-6 6 6-6 6'
                      : 'M19 12H5m6-6-6 6 6 6'
                  }
                  stroke={colors.primary}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </Svg>
            </Pressable>

            <View style={styles.headerContent}>
              <Text
                style={[
                  styles.headerTitle,
                  {
                    fontFamily: boldFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {t.navigation.reports}
              </Text>

              <Text
                style={[
                  styles.headerSubtitle,
                  {
                    fontFamily: textFont,
                    textAlign: isRTL ? 'right' : 'left',
                  },
                ]}
              >
                {t.home.recentReports}
              </Text>
            </View>

            <Pressable
              style={styles.refreshButton}
              onPress={() => void loadReports(true)}
              accessibilityRole="button"
              accessibilityLabel={t.home.retry}
            >
              <Text style={styles.refreshIcon}>↻</Text>
            </Pressable>
          </View>

          {/* SUMMARY */}
          <View style={styles.summaryCard}>
            <Text
              style={[
                styles.summaryLabel,
                {
                  fontFamily: mediumFont,
                  textAlign: isRTL ? 'right' : 'left',
                },
              ]}
            >
              {t.home.recentReports}
            </Text>

            <Text style={styles.summaryNumber}>
              {reports.length}
            </Text>
          </View>

          {/* REFRESH ERROR */}
          {!!error && reports.length > 0 && (
            <Pressable
              style={styles.inlineError}
              onPress={() => void loadReports(true)}
            >
              <Text style={[styles.inlineErrorText, { fontFamily: textFont }]}>
                {error} · {t.home.retry}
              </Text>
            </Pressable>
          )}

          {/* EMPTY STATE */}
          {reports.length === 0 ? (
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
                style={styles.reportButton}
                onPress={() => router.push('/report-issue')}
              >
                <Text
                  style={[
                    styles.reportButtonText,
                    { fontFamily: boldFont },
                  ]}
                >
                  + {t.home.reportIssue}
                </Text>
              </Pressable>
            </View>
          ) : (
            /* REPORT LIST */
            reports.map((report) => {
              const item = report as ReportClassification;
              const categoryName = getCategoryName(item);
              const departmentName = getDepartmentDisplay(item);
              const aiSuggested = isAISuggested(item);

              return (
                <View key={report.id} style={styles.reportCard}>
                  {/* TRACKING CODE AND STATUS */}
                  <View
                    style={[
                      styles.reportTop,
                      isRTL && styles.rowRTL,
                    ]}
                  >
                    <Text style={styles.trackingCode}>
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

                  {/* IMAGE */}
                  {report.imageUrl ? (
                    <Image
                      source={{ uri: report.imageUrl }}
                      style={styles.reportImage}
                      resizeMode="cover"
                    />
                  ) : null}

                  {/* DESCRIPTION */}
                  <Text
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

                  {/* AI NOTICE */}
                  {aiSuggested && (
                    <View
                      style={[
                        styles.aiNotice,
                        isRTL && styles.rowRTL,
                      ]}
                    >
                      <Text style={styles.aiNoticeIcon}>✦</Text>

                      <Text
                        style={[
                          styles.aiNoticeText,
                          {
                            fontFamily: textFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {isRTL
                          ? 'یہ AI کی تجویز ہے۔ حتمی تصدیق منتظم کرے گا۔'
                          : 'AI suggested · Awaiting administrator verification'}
                      </Text>
                    </View>
                  )}

                  {/* REPORT DETAILS */}
                  <View style={styles.reportDetails}>
                    <View style={styles.reportInfoBox}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {getCategoryLabel(item)}
                      </Text>

                      <Text
                        style={[
                          styles.detailValue,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {categoryName || notAssignedText}
                      </Text>
                    </View>

                    <View style={styles.reportInfoBox}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {getDepartmentLabel(item)}
                      </Text>

                      <Text
                        style={[
                          styles.detailValue,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {departmentName || notAssignedText}
                      </Text>
                    </View>

                    <View style={styles.reportInfoBox}>
                      <Text
                        style={[
                          styles.detailLabel,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {isRTL ? 'تاریخ جمع کروائی گئی' : 'SUBMITTED'}
                      </Text>

                      <Text
                        style={[
                          styles.detailValue,
                          {
                            fontFamily: mediumFont,
                            textAlign: isRTL ? 'right' : 'left',
                          },
                        ]}
                      >
                        {formatDate(report.createdAt)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })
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

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    marginBottom: 24,
  },

  rowRTL: {
    flexDirection: 'row-reverse',
  },

  backIconButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
  },

  backArrow: {
    alignSelf: 'center',
  },

  headerContent: {
    flex: 1,
  },

  headerTitle: {
    color: colors.primary,
    fontSize: 21,
  },

  headerSubtitle: {
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 3,
  },

  refreshButton: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },

  refreshIcon: {
    color: colors.primary,
    fontSize: 27,
  },

  summaryCard: {
    backgroundColor: colors.primary,
    borderRadius: 18,
    padding: 20,
    marginBottom: 22,
  },

  summaryLabel: {
    color: '#E6F1E9',
    fontSize: 12,
  },

  summaryNumber: {
    color: colors.textInverse,
    fontFamily: fonts.extraBold,
    fontSize: 37,
    marginTop: 5,
  },

  inlineError: {
    backgroundColor: colors.errorBackground,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },

  inlineErrorText: {
    color: colors.error,
    fontSize: 12,
    textAlign: 'center',
  },

  reportCard: {
    backgroundColor: colors.surface,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 13,
  },

  reportTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 13,
  },

  trackingCode: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 11,
    flexShrink: 1,
  },

  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '65%',
  },

  statusText: {
    fontSize: 10,
  },

  reportImage: {
    width: '100%',
    height: 165,
    borderRadius: 12,
    marginBottom: 13,
    backgroundColor: colors.surfaceSecondary,
  },

  reportDescription: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 23,
    marginBottom: 14,
  },

  aiNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.warningBackground,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 10,
    marginBottom: 14,
  },

  aiNoticeIcon: {
    color: colors.terracotta,
    fontSize: 15,
  },

  aiNoticeText: {
    flex: 1,
    color: colors.text,
    fontSize: 11,
    lineHeight: 19,
  },

  reportDetails: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 13,
    gap: 10,
  },

  reportInfoBox: {
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 5,
  },

  detailLabel: {
    color: colors.textSecondary,
    fontSize: 10,
    letterSpacing: 0.7,
  },

  detailValue: {
    color: colors.primary,
    fontSize: 12,
    lineHeight: 21,
    flexShrink: 1,
  },

  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 27,
    alignItems: 'center',
  },

  emptyIcon: {
    fontSize: 38,
    color: colors.secondary,
    marginBottom: 12,
  },

  emptyTitle: {
    fontSize: 16,
    color: colors.text,
  },

  emptyDescription: {
    fontSize: 12,
    lineHeight: 22,
    color: colors.textSecondary,
    marginTop: 9,
  },

  reportButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: 12,
    marginTop: 20,
  },

  reportButtonText: {
    color: colors.textInverse,
    fontSize: 12,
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

  backButton: {
    padding: 12,
    marginTop: 10,
  },

  backButtonText: {
    color: colors.primary,
    fontSize: 13,
  },

  footer: {
    alignItems: 'center',
    marginTop: 25,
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
