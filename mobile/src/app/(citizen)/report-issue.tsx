
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { File as ExpoFile } from 'expo-file-system';

import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/auth/authService';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.trim() ||
  (Platform.OS === 'web'
    ? 'http://localhost:5000/api'
    : 'http://10.170.40.13:5000/api');

type SelectedImage = {
  uri: string;
  name: string;
  type: string;
};

export default function ReportIssueScreen() {
  const { language, isRTL } = useLanguage();

  const [description, setDescription] = useState('');
  const [image, setImage] = useState<SelectedImage | null>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [locationAddress, setLocationAddress] = useState('');
  const [gettingLocation, setGettingLocation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');

  const copy = {
    en: {
      title: 'Report an Issue',
      subtitle: 'Help improve your community by reporting a local problem.',
      photo: 'Add a Photo',
      photoDescription: 'Take a picture or choose one from your gallery.',
      camera: 'Take Photo',
      gallery: 'Choose Photo',
      changePhoto: 'Change Photo',
      removePhoto: 'Remove Photo',
      description: 'Describe the Issue',
      descriptionHint: 'Explain what happened and where the problem is...',
      location: 'Issue Location',
      locationHint: 'Your current location has not been added.',
      getLocation: 'Get My Location',
      locationFound: 'Location added successfully.',
      locationError: 'Unable to get your location. Please enable location permission and try again.',
      submit: 'Submit Report',
      submitting: 'Submitting Report...',
      missingDescription: 'Please describe the issue.',
      missingImage: 'Please add a photo of the issue.',
      missingLocation: 'Please add the issue location.',
      success: 'Report Submitted!',
      successDescription: 'Your report has been submitted successfully.',
      tracking: 'Tracking Code',
      backHome: 'Back to Home',
      error: 'Something went wrong. Please try again.',
      permissionDenied: 'Permission was not granted.',
      uploadError: 'Unable to upload the selected photo. Please choose another photo.',
    },
    ur: {
      title: 'مسئلہ رپورٹ کریں',
      subtitle: 'اپنے علاقے کا مسئلہ رپورٹ کرکے کمیونٹی کو بہتر بنائیں۔',
      photo: 'تصویر شامل کریں',
      photoDescription: 'تصویر لیں یا گیلری سے منتخب کریں۔',
      camera: 'تصویر لیں',
      gallery: 'گیلری سے منتخب کریں',
      changePhoto: 'تصویر تبدیل کریں',
      removePhoto: 'تصویر ہٹائیں',
      description: 'مسئلے کی تفصیل',
      descriptionHint: 'بتائیں کہ کیا ہوا اور مسئلہ کہاں موجود ہے...',
      location: 'مسئلے کا مقام',
      locationHint: 'آپ کا موجودہ مقام شامل نہیں کیا گیا۔',
      getLocation: 'میرا مقام حاصل کریں',
      locationFound: 'مقام کامیابی سے شامل ہوگیا۔',
      locationError: 'مقام حاصل نہیں ہوسکا۔ لوکیشن کی اجازت دیں اور دوبارہ کوشش کریں۔',
      submit: 'رپورٹ جمع کروائیں',
      submitting: 'رپورٹ جمع ہو رہی ہے...',
      missingDescription: 'براہ کرم مسئلے کی تفصیل لکھیں۔',
      missingImage: 'براہ کرم مسئلے کی تصویر شامل کریں۔',
      missingLocation: 'براہ کرم مسئلے کا مقام شامل کریں۔',
      success: 'رپورٹ جمع ہوگئی!',
      successDescription: 'آپ کی رپورٹ کامیابی سے جمع ہوگئی ہے۔',
      tracking: 'ٹریکنگ کوڈ',
      backHome: 'ہوم پر واپس جائیں',
      error: 'کچھ غلط ہوگیا۔ دوبارہ کوشش کریں۔',
      permissionDenied: 'اجازت نہیں ملی۔',
      uploadError: 'تصویر اپ لوڈ نہیں ہوسکی۔ براہ کرم دوسری تصویر منتخب کریں۔',
    },
  }[language];

  const textAlign = isRTL ? 'right' : 'left';

  const chooseImage = async (source: 'camera' | 'gallery') => {
    try {
      let result: ImagePicker.ImagePickerResult;

      if (source === 'camera') {
        const permission =
          await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(copy.permissionDenied);
          return;
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
      } else {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(copy.permissionDenied);
          return;
        }

        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
      }

      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];

      setImage({
        uri: asset.uri,
        name: asset.fileName || `pukaar-report-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      });
    } catch (error) {
      Alert.alert(
        copy.error,
        error instanceof Error ? error.message : copy.error
      );
    }
  };

  const getCurrentLocation = async () => {
    try {
      setGettingLocation(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(copy.permissionDenied);
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      setLatitude(current.coords.latitude);
      setLongitude(current.coords.longitude);

      const addresses = await Location.reverseGeocodeAsync({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
      });

      if (addresses.length > 0) {
        const address = addresses[0];

        const formatted = [
          address.name,
          address.street,
          address.district,
          address.city,
        ]
          .filter(Boolean)
          .filter((value, index, array) => array.indexOf(value) === index)
          .join(', ');

        setLocationAddress(
          formatted ||
            `${current.coords.latitude.toFixed(6)}, ${current.coords.longitude.toFixed(6)}`
        );
      } else {
        setLocationAddress(
          `${current.coords.latitude.toFixed(6)}, ${current.coords.longitude.toFixed(6)}`
        );
      }
    } catch {
      Alert.alert(copy.locationError);
    } finally {
      setGettingLocation(false);
    }
  };

  const submitReport = async () => {
    if (!description.trim()) {
      Alert.alert(copy.missingDescription);
      return;
    }

    if (description.trim().length > 2000) {
      Alert.alert('Description must not exceed 2,000 characters.');
      return;
    }

    if (!image) {
      Alert.alert(copy.missingImage);
      return;
    }

    if (latitude === null || longitude === null) {
      Alert.alert(copy.missingLocation);
      return;
    }

    try {
      setSubmitting(true);

      const token = await authService.getToken();

      if (!token) {
        Alert.alert(copy.error);
        router.replace('/(auth)/login');
        return;
      }

      const formData = new FormData();

      formData.append('description', description.trim());
      formData.append('latitude', String(latitude));
      formData.append('longitude', String(longitude));

      if (locationAddress) {
        formData.append('locationAddress', locationAddress);
      }

      // Web uses a browser Blob.
      // Native Expo uses Expo's Blob-compatible File object.
      if (Platform.OS === 'web') {
        const fileResponse = await fetch(image.uri);

        if (!fileResponse.ok) {
          throw new Error(copy.uploadError);
        }

        const blob = await fileResponse.blob();

        formData.append(
          'image',
          blob,
          image.name
        );
      } else {
        const nativeFile = new ExpoFile(image.uri);

        formData.append(
          'image',
          nativeFile,
          image.name
        );
      }

      const response = await fetch(`${API_BASE_URL}/reports`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || copy.error);
      }

      const code =
        data.report?.trackingCode ||
        data.report?.trackingId ||
        data.trackingCode ||
        '';

      setTrackingCode(code || 'Submitted');
    } catch (error) {
      Alert.alert(
        copy.error,
        error instanceof Error ? error.message : copy.error
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (trackingCode) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <Ionicons
              name="checkmark"
              size={46}
              color={colors.success}
            />
          </View>

          <Text style={styles.successTitle}>{copy.success}</Text>

          <Text style={styles.successDescription}>
            {copy.successDescription}
          </Text>

          {trackingCode !== 'Submitted' && (
            <View style={styles.trackingCard}>
              <Text style={styles.trackingLabel}>{copy.tracking}</Text>
              <Text style={styles.trackingCode}>{trackingCode}</Text>
            </View>
          )}

          <Pressable
            style={styles.primaryButton}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.primaryButtonText}>
              {copy.backHome}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              { flexDirection: isRTL ? 'row-reverse' : 'row' },
            ]}
          >
            <Pressable
              onPress={() => router.back()}
              style={styles.backButton}
              hitSlop={8}
            >
              <Ionicons
                name={isRTL ? 'chevron-forward' : 'chevron-back'}
                size={25}
                color={colors.primary}
              />
            </Pressable>

            <View style={styles.headerText}>
              <Text style={[styles.title, { textAlign }]}>
                {copy.title}
              </Text>
              <Text style={[styles.subtitle, { textAlign }]}>
                {copy.subtitle}
              </Text>
            </View>
          </View>

          {/* Photo card */}
          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { textAlign }]}>
              {copy.photo}
            </Text>

            <Text style={[styles.helperText, { textAlign }]}>
              {copy.photoDescription}
            </Text>

            {image ? (
              <View style={styles.imagePreviewContainer}>
                <Image
                  source={{ uri: image.uri }}
                  style={styles.imagePreview}
                  resizeMode="cover"
                />

                <View
                  style={[
                    styles.imageActions,
                    { flexDirection: isRTL ? 'row-reverse' : 'row' },
                  ]}
                >
                  <Pressable
                    onPress={() => chooseImage('gallery')}
                    style={styles.secondaryButton}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {copy.changePhoto}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setImage(null)}
                    style={styles.removeButton}
                  >
                    <Text style={styles.removeButtonText}>
                      {copy.removePhoto}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View
                style={[
                  styles.photoButtons,
                  { flexDirection: isRTL ? 'row-reverse' : 'row' },
                ]}
              >
                <Pressable
                  onPress={() => chooseImage('camera')}
                  style={styles.photoButton}
                >
                  <View style={styles.photoIconContainer}>
                    <Ionicons
                      name="camera-outline"
                      size={29}
                      color={colors.primary}
                    />
                  </View>

                  <Text style={styles.photoButtonText}>
                    {copy.camera}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => chooseImage('gallery')}
                  style={styles.photoButton}
                >
                  <View style={styles.photoIconContainer}>
                    <Ionicons
                      name="images-outline"
                      size={29}
                      color={colors.primary}
                    />
                  </View>

                  <Text style={styles.photoButtonText}>
                    {copy.gallery}
                  </Text>
                </Pressable>
              </View>
            )}
          </View>

          {/* Description card */}
          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { textAlign }]}>
              {copy.description}
            </Text>

            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={copy.descriptionHint}
              placeholderTextColor={colors.textSecondary}
              multiline
              maxLength={2000}
              textAlign={textAlign}
              style={[
                styles.descriptionInput,
                { writingDirection: isRTL ? 'rtl' : 'ltr' } as any,
              ]}
            />

            <Text style={styles.characterCount}>
              {description.length}/2000
            </Text>
          </View>

          {/* Location card */}
          <View style={styles.card}>
            <Text style={[styles.sectionTitle, { textAlign }]}>
              {copy.location}
            </Text>

            <View
              style={[
                styles.locationBox,
                { flexDirection: isRTL ? 'row-reverse' : 'row' },
              ]}
            >
              <Ionicons
                name="location-outline"
                size={23}
                color={colors.primary}
              />

              <Text style={[styles.locationText, { textAlign }]}>
                {locationAddress || copy.locationHint}
              </Text>
            </View>

            <Pressable
              style={[
                styles.secondaryButton,
                gettingLocation && styles.disabledButton,
              ]}
              onPress={getCurrentLocation}
              disabled={gettingLocation}
            >
              {gettingLocation ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.secondaryButtonText}>
                  {copy.getLocation}
                </Text>
              )}
            </Pressable>

            {latitude !== null && longitude !== null && (
              <Text style={styles.locationSuccess}>
                ✓ {copy.locationFound}
              </Text>
            )}
          </View>

          {/* Submit */}
          <Pressable
            style={[
              styles.primaryButton,
              submitting && styles.disabledButton,
            ]}
            onPress={submitReport}
            disabled={submitting}
          >
            {submitting ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={colors.textInverse} />
                <Text style={styles.primaryButtonText}>
                  {copy.submitting}
                </Text>
              </View>
            ) : (
              <Text style={styles.primaryButtonText}>
                {copy.submit}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
    gap: 18,
  },
  header: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 0,
  },
  headerText: {
    flex: 1,
    gap: 5,
  },
  title: {
    fontSize: 24,
    color: colors.text,
    fontFamily: fonts.bold,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 21,
    color: colors.textSecondary,
    fontFamily: fonts.regular,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 17,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    color: colors.text,
    fontFamily: fonts.bold,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.textSecondary,
    fontFamily: fonts.regular,
  },
  photoButtons: {
    gap: 12,
  },
  photoButton: {
    flex: 1,
    minHeight: 112,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  photoIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtonText: {
    color: colors.primary,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  imagePreviewContainer: {
    gap: 12,
  },
  imagePreview: {
    width: '100%',
    height: 210,
    borderRadius: 14,
    backgroundColor: colors.surfaceSecondary,
  },
  imageActions: {
    gap: 10,
  },
  descriptionInput: {
    minHeight: 130,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    padding: 14,
    color: colors.text,
    fontSize: 14,
    lineHeight: 23,
    fontFamily: fonts.regular,
    textAlignVertical: 'top',
  },
  characterCount: {
    textAlign: 'right',
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: fonts.regular,
  },
  locationBox: {
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 13,
  },
  locationText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 19,
    fontFamily: fonts.regular,
  },
  locationSuccess: {
    color: colors.success,
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: colors.textInverse,
    fontSize: 14,
    fontFamily: fonts.bold,
  },
  secondaryButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  removeButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.errorBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    color: colors.error,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  disabledButton: {
    opacity: 0.6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  successContainer: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  successIcon: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.successBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  successTitle: {
    fontSize: 23,
    color: colors.text,
    fontFamily: fonts.bold,
    textAlign: 'center',
  },
  successDescription: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'center',
    fontFamily: fonts.regular,
  },
  trackingCard: {
    width: '100%',
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 8,
  },
  trackingLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: fonts.medium,
  },
  trackingCode: {
    fontSize: 19,
    color: colors.primary,
    fontFamily: fonts.bold,
  },
});
