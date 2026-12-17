/**
 * Player screen — port of the WP7 Panorama's first item (PiViewModel).
 *
 * Compact header (digit counter + base badge + instrument), hero note
 * display with digit→note mapping, a 5-note tappable strip, a position
 * scrubber, an "up next" piano roll, and the transport row.
 */

import { useCallback, useState } from 'react';
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StaffView } from '../components/StaffView';

import {
  cancelBackgroundCalculation,
  cycleInstrument,
  getCurrentDigit,
  getDigitTotal,
  getNoteStrip,
  getUpcomingNotes,
  getVisibleNotes,
  seekToDigit,
  stepNext,
  stepPrevious,
  tapNoteAt,
  togglePlay,
} from '../playback';
import { usePlayerStore } from '../state/player';
import { useSettingsStore } from '../state/settings';
import { useCalculationStore } from '../state/calculation';
import { iconForInstrument } from '../ui/instrument-icons';
import { colors, fontSizes, spacing } from '../ui/theme';

const UPCOMING_COUNT = 7;

function StripKey({
  testID,
  label,
  digitLabel,
  highlighted,
  disabled,
  onPress,
}: {
  testID: string;
  label: string | null;
  digitLabel: string;
  highlighted: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      testID={testID}
      style={[
        styles.stripKey,
        highlighted && styles.stripKeyCurrent,
        disabled && styles.stripKeyDisabled,
      ]}
      onPressIn={onPress}
      disabled={disabled}
      activeOpacity={0.6}
    >
      <Text
        style={[styles.stripKeyNote, highlighted && styles.stripKeyNoteCurrent]}
      >
        {label ?? '–'}
      </Text>
      <Text style={styles.stripKeyDigit}>{digitLabel}</Text>
    </TouchableOpacity>
  );
}

function Scrubber({ value, max }: { value: number; max: number }) {
  const [trackWidth, setTrackWidth] = useState(0);

  const seekFromTouch = useCallback(
    (locationX: number) => {
      const width = Math.max(1, trackWidth);
      const ratio = Math.max(0, Math.min(1, locationX / width));
      seekToDigit(Math.round(ratio * Math.max(0, max - 1)));
    },
    [max, trackWidth],
  );

  const ratio = max > 1 ? value / (max - 1) : 0;
  // Pixel positioning from the measured track width — precise at any digit
  // count, unlike percentage strings which don't reliably re-resolve tiny
  // ratio deltas (e.g. skipping 100 of 955,430 digits).
  const fillWidth = Math.max(0, Math.min(trackWidth, ratio * trackWidth));
  // Position readout pill is the knob; clamped so it never leaves the track.
  const labelText = (value + 1).toLocaleString();
  const labelWidth = 88;
  const labelLeft = Math.max(
    0,
    Math.min(
      trackWidth - labelWidth,
      ratio * trackWidth - labelWidth / 2,
    ),
  );

  return (
    <View style={styles.scrubWrap}>
      <View style={styles.scrubLabels}>
        <Text style={styles.scrubLabel}>1</Text>
        <Text style={styles.scrubLabel}>{max.toLocaleString()}</Text>
      </View>
      <View
        testID="scrubber"
        style={styles.scrubTrack}
        onLayout={(e) => {
          setTrackWidth(e.nativeEvent.layout.width);
        }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => seekFromTouch(e.nativeEvent.locationX)}
        onResponderMove={(e) => seekFromTouch(e.nativeEvent.locationX)}
      >
        <View pointerEvents="none" style={styles.scrubTrackLine} />
        <View
          pointerEvents="none"
          style={[styles.scrubFill, { width: fillWidth }]}
        />
        <View
          pointerEvents="none"
          style={[styles.scrubLabelPill, { left: labelLeft }]}
        >
          <Text style={styles.scrubPillChevron}>{'‹'}</Text>
          <Text style={styles.scrubLabelPillText}>{labelText}</Text>
          <Text style={styles.scrubPillChevron}>{'›'}</Text>
        </View>
      </View>
    </View>
  );
}

export function PlayerScreen() {
  const digitIndex = usePlayerStore((s) => s.digitIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const instrumentId = useSettingsStore((s) => s.instrumentId);
  const isCalculating = useCalculationStore((s) => s.isCalculating);
  const progressDigit = useCalculationStore((s) => s.progressDigit);
  const targetDigits = useCalculationStore((s) => s.targetDigits);

  const notes = getVisibleNotes();
  const currentDigit = getCurrentDigit();
  const strip = getNoteStrip();
  const upcoming = getUpcomingNotes(UPCOMING_COUNT);
  const total = getDigitTotal();

  const onTogglePlay = useCallback(() => {
    togglePlay().catch(() => undefined);
  }, []);

  const onCancelCalculation = useCallback(() => {
    cancelBackgroundCalculation();
    // Keep isCalculating true so the progress stays visible — the partial
    // digits are now the active source. User toggles precomputed in Settings
    // to revert.
  }, []);

  // Back-compat testIDs for the three central strip keys.
  const testIdForOffset = (offset: number): string => {
    switch (offset) {
      case -2:
        return 'note-prev2';
      case -1:
        return 'note-previous';
      case 0:
        return 'note-current';
      case 1:
        return 'note-next';
      case 2:
        return 'note-next2';
      default:
        return `note-offset-${offset}`;
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Scrollable column: on Android the tab bar, adaptive banner and
          system nav bar leave less height than the fixed player content
          needs, and Android hard-clips overflow at the container edge —
          which cut the transport row and staff off behind the tab bar.
          The ScrollView keeps the identical layout when it fits and
          scrolls only when it doesn't. */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
      {/* Compact header: counter + base badge + instrument */}
      <View style={styles.header}>
        <Text testID="counter" style={styles.counter}>
          {(digitIndex + 1).toLocaleString()} of {total.toLocaleString()}
        </Text>
        <View style={styles.headerRight}>
          <View testID="base-indicator" style={styles.baseBadge}>
            <Text style={styles.baseBadgeText}>BASE 12</Text>
          </View>
          <TouchableOpacity
            testID="instrument-button"
            style={styles.instrumentButton}
            onPress={cycleInstrument}
            activeOpacity={0.7}
          >
            <Image
              source={iconForInstrument(instrumentId)}
              style={styles.instrumentIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Hero: digit → note, both large with fixed widths (no jitter) */}
      <View style={styles.hero}>
        <Text testID="current-digit" style={styles.heroDigitBig}>
          {currentDigit ?? '–'}
        </Text>
        <Ionicons
          name="arrow-forward"
          size={ANDROID ? 32 : 40}
          color={colors.muted}
          // The glyph carries left-side padding; nudge right so it sits
          // optically centered between the digit and the note.
          style={{ transform: [{ translateX: 6 }] }}
        />
        <Text style={styles.heroNoteBig}>{notes.current ?? '–'}</Text>
      </View>

      {/* 5-note tappable strip */}
      <View style={styles.strip}>
        {strip.map((s) => (
          <StripKey
            key={s.offset}
            testID={testIdForOffset(s.offset)}
            label={s.note}
            digitLabel={
              s.note
                ? (s.base10Digit ?? (s.digitIndex + 1).toLocaleString())
                : '·'
            }
            highlighted={s.offset === 0}
            disabled={!s.note}
            onPress={() => tapNoteAt(s.offset)}
          />
        ))}
      </View>

      {/* Position scrubber */}
      <Scrubber value={digitIndex} max={total} />

      {/* Up next roll */}
      <View style={styles.rollWrap}>
        <Text style={styles.rollLabel}>UP NEXT</Text>
        <View style={styles.roll}>
          {upcoming.map((u, i) => (
            <View
              key={u.digitIndex}
              testID={i === 0 ? 'upnext-first' : `upnext-${i}`}
              style={[styles.rollCell, i === 0 && styles.rollCellHit]}
            >
              <Text
                style={[
                  styles.rollCellDigit,
                  i === 0 && styles.rollCellDigitHit,
                ]}
              >
                {u.digit ?? '·'}
              </Text>
              <Text style={styles.rollCellNote}>{u.note ?? '·'}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Transport */}
      <View style={styles.transportRow}>
        <TouchableOpacity
          testID="transport-previous"
          style={styles.transportButton}
          onPress={stepPrevious}
          activeOpacity={0.6}
        >
          <Ionicons name="play-skip-back" size={32} color={colors.text} />
        </TouchableOpacity>
        <TouchableOpacity
          testID="transport-play"
          style={[styles.transportButton, styles.playButton]}
          onPress={onTogglePlay}
          activeOpacity={0.6}
        >
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={ANDROID ? 32 : 40}
            color={colors.text}
          />
        </TouchableOpacity>
        <TouchableOpacity
          testID="transport-next"
          style={styles.transportButton}
          onPress={stepNext}
          activeOpacity={0.6}
        >
          <Ionicons name="play-skip-forward" size={32} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Live score: tappable, swipe-to-scrub staff */}
      <StaffView />

      {/* Background-calculation banner (below transport so it never shifts the player UI) */}
      {isCalculating && (
        <View style={styles.calcBanner}>
          <Text testID="calc-progress" style={styles.calcProgress}>
            {progressDigit < 0
              ? `Computing… term ${(-progressDigit).toLocaleString()}`
              : `Digit ${progressDigit.toLocaleString()} of ${targetDigits.toLocaleString()}`}
          </Text>
          <TouchableOpacity
            testID="calc-cancel"
            style={styles.calcCancel}
            onPress={onCancelCalculation}
            activeOpacity={0.7}
          >
            <Ionicons name="stop-circle" size={28} color={colors.danger} />
          </TouchableOpacity>
        </View>
      )}
      </ScrollView>
    </SafeAreaView>
  );
}

// The compact sizes exist to fit the staff above the tab bar on
// Android, where the ad banner and system nav bar eat vertical space.
// iOS has room to spare, so it keeps the original larger forms.
const ANDROID = Platform.OS === 'android';
const sizes = {
  headerMarginBottom: ANDROID ? spacing.xs : spacing.sm,
  heroPaddingVertical: ANDROID ? spacing.xs : spacing.sm,
  heroFontSize: ANDROID ? 40 : 56,
  stripMarginVertical: ANDROID ? spacing.xs : spacing.sm,
  stripKeyHeight: ANDROID ? 68 : 92,
  // Taller scrubber on iOS: bigger drag target, room to spare.
  scrubTrackHeight: ANDROID ? 40 : 88,
  scrubLineTop: ANDROID ? 16 : 40,
  scrubPillTop: ANDROID ? 8 : 28,
  scrubPillHeight: ANDROID ? 24 : 32,
  rollPaddingVertical: ANDROID ? spacing.sm : spacing.md,
  rollLabelMarginBottom: ANDROID ? spacing.xs : spacing.sm,
  rollCellMinHeight: ANDROID ? 52 : 64,
  transportMarginTop: ANDROID ? spacing.xs : spacing.sm,
  transportMarginBottom: ANDROID ? spacing.xs : spacing.md,
  playButtonSize: ANDROID ? 56 : 72,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: sizes.headerMarginBottom,
  },
  counter: {
    color: colors.accent,
    fontSize: fontSizes.body,
    fontWeight: '600',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  baseBadge: {
    borderWidth: 1,
    borderColor: colors.accent,
    borderRadius: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  baseBadgeText: {
    color: colors.accent,
    fontSize: fontSizes.tiny,
    fontWeight: '600',
  },
  instrumentButton: {
    width: 40,
    height: 40,
  },
  instrumentIcon: {
    width: 40,
    height: 40,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: sizes.heroPaddingVertical,
  },
  heroDigitBig: {
    color: colors.accent,
    fontSize: sizes.heroFontSize,
    fontWeight: '200',
    // Fixed width keeps the layout stable across digit values; right-aligned
    // so the digit sits as close to the arrow as the note does (symmetric).
    // Matches heroNoteBig's width so the arrow sits optically centered.
    minWidth: 120,
    textAlign: 'right',
  },
  heroNoteBig: {
    color: colors.text,
    fontSize: sizes.heroFontSize,
    fontWeight: '200',
    // Fixed width for 1-2 char note names ("F" vs "F#"), left-aligned.
    minWidth: 120,
    textAlign: 'left',
  },
  strip: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing.xs,
    marginVertical: sizes.stripMarginVertical,
  },
  stripKey: {
    flex: 1,
    height: sizes.stripKeyHeight,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  stripKeyCurrent: {
    borderColor: colors.accent,
    backgroundColor: '#0d1f2a',
  },
  stripKeyDisabled: {
    opacity: 0.4,
  },
  stripKeyNote: {
    color: colors.text,
    fontSize: fontSizes.title,
    fontWeight: '700',
  },
  stripKeyNoteCurrent: {
    color: colors.accent,
  },
  stripKeyDigit: {
    color: colors.muted,
    fontSize: fontSizes.tiny,
  },
  scrubWrap: {
    width: '100%',
    marginVertical: spacing.xs,
  },
  scrubLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  scrubLabel: {
    color: colors.muted,
    fontSize: fontSizes.tiny,
  },
  scrubTrack: {
    height: sizes.scrubTrackHeight,
    justifyContent: 'center',
    // Keep the touch target clear of Android's edge back-gesture zones
    // (a drag starting near the screen edge would otherwise minimize the app).
    marginHorizontal: spacing.md,
  },
  scrubTrackLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: sizes.scrubLineTop,
    height: 8,
    backgroundColor: colors.surfaceRaised,
    borderRadius: 4,
  },
  scrubFill: {
    position: 'absolute',
    left: 0,
    top: sizes.scrubLineTop,
    height: 8,
    backgroundColor: colors.accent,
    borderRadius: 4,
  },
  scrubLabelPill: {
    position: 'absolute',
    top: sizes.scrubPillTop,
    width: 88,
    height: sizes.scrubPillHeight,
    borderRadius: sizes.scrubPillHeight / 2,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.accent,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  scrubPillChevron: {
    color: colors.muted,
    fontSize: fontSizes.small,
    fontWeight: '700',
  },
  scrubLabelPillText: {
    color: colors.text,
    fontSize: fontSizes.tiny,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  rollWrap: {
    width: '100%',
    paddingVertical: sizes.rollPaddingVertical,
  },
  rollLabel: {
    color: colors.muted,
    fontSize: fontSizes.tiny,
    letterSpacing: 1,
    marginBottom: sizes.rollLabelMarginBottom,
  },
  roll: {
    flexDirection: 'row',
    gap: 6,
  },
  rollCell: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    // Taller than wide: periodic-table cell proportions for digit + note.
    minHeight: sizes.rollCellMinHeight,
  },
  rollCellHit: {
    backgroundColor: colors.accentDim,
    borderColor: colors.accent,
  },
  rollCellDigit: {
    color: colors.text,
    fontSize: fontSizes.title,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  rollCellDigitHit: {
    color: colors.accent,
  },
  rollCellNote: {
    color: colors.muted,
    fontSize: fontSizes.tiny,
  },
  calcBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginVertical: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: 8,
  },
  calcProgress: {
    flex: 1,
    color: colors.accent,
    fontSize: fontSizes.body,
  },
  calcCancel: {
    padding: spacing.xs,
  },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    gap: spacing.xl,
    marginTop: sizes.transportMarginTop,
    marginBottom: sizes.transportMarginBottom,
  },
  transportButton: {
    padding: spacing.sm,
  },
  playButton: {
    backgroundColor: colors.accentDim,
    borderRadius: sizes.playButtonSize / 2,
    width: sizes.playButtonSize,
    height: sizes.playButtonSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
