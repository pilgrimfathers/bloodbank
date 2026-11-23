import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import type { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { makePoster, photoToDataUrl } from '@/src/utils/poster';
import { showMessage } from '@/src/utils/dialog';
import { palette, radius, space } from '@/src/theme';
import Button from '@/src/components/ui/Button';
import Screen from '@/src/components/ui/Screen';
import Text from '@/src/components/ui/Text';
import { useI18n } from '@/src/i18n';

// Thank-you poster for a donation that was just logged. The optional photo is
// sent with the render request only and is never stored.
export default function DonationPosterScreen() {
  const params = useLocalSearchParams<{
    name: string; bloodType: string; date: string; hospital?: string; count?: string;
  }>();
  const { t, language } = useI18n();
  const [photo, setPhoto] = useState<string | null>(null);
  const [poster, setPoster] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const latest = useRef<File | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    makePoster({
      name: params.name,
      bloodType: params.bloodType,
      date: params.date,
      hospital: params.hospital,
      donationCount: params.count ? Number(params.count) : undefined,
      photo: photo ?? undefined,
      language: language ?? 'en',
    }, latest.current)
      .then(file => {
        latest.current = file;
        if (!cancelled) setPoster(file);
      })
      .catch(error => {
        console.error('Error making poster:', error);
        if (!cancelled) setFailed(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo, language]);

  // Clean up the cached poster when leaving the screen.
  useEffect(() => () => {
    if (latest.current?.exists) latest.current.delete();
  }, []);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    try {
      setPhoto(await photoToDataUrl(asset.uri, asset.width, asset.height));
    } catch (error) {
      console.error('Could not read photo:', error);
      showMessage(t('poster.title'), t('poster.couldNotMake'));
    }
  };

  const share = async () => {
    if (!poster) return;
    try {
      await Sharing.shareAsync(poster.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('poster.title') });
    } catch (error) {
      console.error('Share failed:', error);
    }
  };

  return (
    <Screen back title={t('poster.title')} subtitle={t('poster.subtitle')}>
      <View style={styles.preview}>
        {poster && <Image source={{ uri: poster.uri }} style={[styles.image, loading && styles.dim]} resizeMode="contain" />}
        {loading && (
          <View style={styles.overlay}>
            <ActivityIndicator color={palette.blood} />
            <Text variant="caption" color={palette.inkMuted}>{t('poster.making')}</Text>
          </View>
        )}
        {failed && !loading && (
          <View style={styles.overlay}>
            <Text variant="body" color={palette.blood} style={styles.center}>{t('poster.couldNotMake')}</Text>
          </View>
        )}
      </View>

      <View style={styles.actions}>
        <Button icon="share-variant" label={t('poster.share')} onPress={share} disabled={!poster || loading} />
        <Button
          variant="secondary"
          icon="image-plus"
          label={photo ? t('poster.changePhoto') : t('poster.addPhoto')}
          onPress={pickPhoto}
          disabled={loading}
        />
        {photo && (
          <Button variant="quiet" icon="trash-can-outline" label={t('poster.removePhoto')} onPress={() => setPhoto(null)} disabled={loading} />
        )}
        <Text variant="caption" color={palette.inkMuted} style={styles.center}>{t('poster.photoPrivacy')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: {
    aspectRatio: 4 / 5,
    width: '100%',
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: palette.bloodTint,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  dim: {
    opacity: 0.4,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
  },
  actions: {
    gap: space.md,
    marginTop: space.lg,
  },
  center: {
    textAlign: 'center',
  },
});
