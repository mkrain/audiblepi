/**
 * Settings screen — port of the WP7 Panorama's second item
 * (SettingsViewmodel).
 *
 * Instrument / skip / tempo / digit-count pickers, loop-sound and
 * precomputed switches. Toggling off precomputed starts a background pi
 * calculation and navigates to the Player screen to show progress.
 */

import { Children, isValidElement, useCallback, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import {
  cancelBackgroundCalculation,
  startBackgroundCalculation,
  switchToPrecomputed,
} from '../playback';
import { INSTRUMENTS } from '../lib/notes';
import { useCalculationStore } from '../state/calculation';
import type { RootTabParamList } from '../navigation';
import {
  COMPUTED_DIGIT_OPTIONS,
  SKIP_OPTIONS,
  TEMPO_OPTIONS,
  useSettingsStore,
} from '../state/settings';
import { colors, fontSizes, spacing } from '../ui/theme';

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowControl}>{children}</View>
    </View>
  );
}

function ThemedPicker({
  testID,
  selectedValue,
  onValueChange,
  children,
}: {
  testID: string;
  selectedValue: number;
  onValueChange: (value: number) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  // iOS renders Picker as an inline wheel at ~216pt per row, which
  // stretches the settings list, and height caps/clipping break its
  // row rendering. Use a dropdown + option list there instead, like
  // Android's native dropdown.
  if (Platform.OS === 'ios') {
    const options = Children.toArray(children)
      .filter(isValidElement)
      .map((child) => {
        const props = child.props as { label: string; value: number };
        return { label: props.label, value: Number(props.value) };
      });
    const selected = options.find((o) => o.value === selectedValue);
    return (
      <>
        <Pressable
          testID={testID}
          accessibilityRole="button"
          style={styles.dropdown}
          onPress={() => setOpen(true)}
        >
          <Text style={styles.dropdownLabel}>{selected?.label ?? ''}</Text>
          <Text style={styles.dropdownChevron}>{'\u25BE'}</Text>
        </Pressable>
        <Modal
          visible={open}
          transparent
          animationType="fade"
          onRequestClose={() => setOpen(false)}
        >
          <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
            <View style={styles.modalCard}>
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  style={styles.modalRow}
                  onPress={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalRowLabel,
                      option.value === selectedValue && styles.modalRowSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Pressable>
        </Modal>
      </>
    );
  }

  return (
    <Picker
      testID={testID}
      selectedValue={selectedValue}
      onValueChange={(value) => onValueChange(Number(value))}
      style={styles.picker}
      itemStyle={styles.pickerItem}
      dropdownIconColor={colors.accent}
    >
      {children}
    </Picker>
  );
}

export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<BottomTabNavigationProp<RootTabParamList>>();
  const instrumentId = useSettingsStore((s) => s.instrumentId);
  const skipStep = useSettingsStore((s) => s.skipStep);
  const tempoMs = useSettingsStore((s) => s.tempoMs);
  const digitCount = useSettingsStore((s) => s.digitCount);
  const loopSound = useSettingsStore((s) => s.loopSound);
  const usePrecomputed = useSettingsStore((s) => s.usePrecomputed);
  const setInstrumentId = useSettingsStore((s) => s.setInstrumentId);
  const setSkipStep = useSettingsStore((s) => s.setSkipStep);
  const setTempoMs = useSettingsStore((s) => s.setTempoMs);
  const setDigitCount = useSettingsStore((s) => s.setDigitCount);
  const setLoopSound = useSettingsStore((s) => s.setLoopSound);
  const setUsePrecomputed = useSettingsStore((s) => s.setUsePrecomputed);

  const calcStart = useCalculationStore((s) => s.start);
  const calcSetProgress = useCalculationStore((s) => s.setProgress);
  const calcFinish = useCalculationStore((s) => s.finish);

  const startComputed = useCallback(
    (rounds: number) => {
      // Cancel any existing calculation first (defensive).
      cancelBackgroundCalculation();
      setDigitCount(rounds);
      setUsePrecomputed(false);
      calcStart(rounds);
      startBackgroundCalculation(
        rounds,
        (digitIndex) => calcSetProgress(digitIndex),
        (divisor) => calcSetProgress(-divisor),
        (completed) => {
          if (completed) {
            calcFinish();
          }
          // If cancelled, isCalculating stays true until user toggles
          // precomputed back on — the partial digits remain active.
        },
      );
    },
    [calcFinish, calcSetProgress, calcStart, setDigitCount, setUsePrecomputed],
  );

  const onTogglePrecomputed = useCallback(
    (value: boolean) => {
      if (value) {
        switchToPrecomputed();
        calcFinish();
        return;
      }
      // Switch to the Machin calculator: run in background with live progress
      // on the Player screen. Navigate there immediately.
      // Reset digitCount to a supported computed value (it was 1M for precomputed).
      startComputed(1000);
      navigation.navigate('Player');
    },
    [startComputed, navigation],
  );

  const onDigitCountChange = useCallback(
    (value: number) => {
      // In calculated mode, changing the digit count restarts the background
      // computation with the new target.
      if (!useSettingsStore.getState().usePrecomputed) {
        startComputed(value);
        return;
      }
      setDigitCount(value);
    },
    [startComputed, setDigitCount],
  );

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: insets.top + spacing.md },
        ]}
      >
        <SettingRow label="Instrument">
          <ThemedPicker
            testID="picker-instrument"
            selectedValue={instrumentId}
            onValueChange={setInstrumentId}
          >
            {INSTRUMENTS.map((instrument) => (
              <Picker.Item
                key={instrument.id}
                label={instrument.name}
                value={instrument.id}
              />
            ))}
          </ThemedPicker>
        </SettingRow>

        <SettingRow label="Previous/Next Skip">
          <ThemedPicker
            testID="picker-skip"
            selectedValue={skipStep}
            onValueChange={setSkipStep}
          >
            {SKIP_OPTIONS.map((option) => (
              <Picker.Item
                key={option}
                label={option === 1 ? '1 digit' : `${option} digits`}
                value={option}
              />
            ))}
          </ThemedPicker>
        </SettingRow>

        <SettingRow label="Tempo (milliseconds)">
          <ThemedPicker
            testID="picker-tempo"
            selectedValue={tempoMs}
            onValueChange={setTempoMs}
          >
            {TEMPO_OPTIONS.map((option) => (
              <Picker.Item
                key={option}
                label={`${option} ms`}
                value={option}
              />
            ))}
          </ThemedPicker>
        </SettingRow>

        {usePrecomputed ? (
          <SettingRow label="Number of Pi Digits">
            <Text style={styles.staticValue}>1,000,000 (from file)</Text>
          </SettingRow>
        ) : (
          <SettingRow label="Number of Pi Digits">
            <ThemedPicker
              testID="picker-digits"
              selectedValue={digitCount}
              onValueChange={(v) => onDigitCountChange(Number(v))}
            >
              {COMPUTED_DIGIT_OPTIONS.map((option) => (
                <Picker.Item
                  key={option}
                  label={option.toLocaleString()}
                  value={option}
                />
              ))}
            </ThemedPicker>
          </SettingRow>
        )}

        <SettingRow label="Loop Sound">
          <Switch
            testID="switch-loop"
            value={loopSound}
            onValueChange={setLoopSound}
            trackColor={{ false: colors.border, true: colors.accentDim }}
            thumbColor={loopSound ? colors.accent : colors.muted}
          />
        </SettingRow>

        <SettingRow label="Precomputed Digits">
          <Switch
            testID="switch-precomputed"
            value={usePrecomputed}
            onValueChange={onTogglePrecomputed}
            trackColor={{ false: colors.border, true: colors.accentDim }}
            thumbColor={usePrecomputed ? colors.accent : colors.muted}
          />
        </SettingRow>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    padding: spacing.md,
    // Spread the rows over the full height now that dropdowns freed
    // the space the wheels took; shorter screens just scroll.
    ...(Platform.OS === 'ios'
      ? { flexGrow: 1, justifyContent: 'space-evenly' as const }
      : null),
  },
  row: {
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingBottom: spacing.sm,
    // Dropdowns freed the vertical space the wheels took; let the
    // iOS rows breathe.
    ...(Platform.OS === 'ios'
      ? { paddingBottom: spacing.md }
      : null),
  },
  rowLabel: {
    color: colors.accent,
    fontSize: fontSizes.small,
    fontWeight: '600',
    marginBottom: spacing.xs,
    ...(Platform.OS === 'ios' ? { marginBottom: spacing.sm } : null),
  },
  rowControl: {
    minHeight: 48,
    justifyContent: 'center',
    // Constrain width so there's gutter space on the sides for scrolling
    // without accidentally triggering the picker.
    maxWidth: 320,
    alignSelf: 'center',
    width: '100%',
  },
  picker: {
    color: colors.text,
    backgroundColor: colors.surface,
  },
  pickerItem: {
    color: colors.text,
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 56,
  },
  dropdownLabel: {
    color: colors.text,
    fontSize: fontSizes.body,
  },
  dropdownChevron: {
    color: colors.accent,
    fontSize: fontSizes.body,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: spacing.xs,
    width: '100%',
    maxWidth: 360,
  },
  modalRow: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  modalRowLabel: {
    color: colors.text,
    fontSize: fontSizes.body,
  },
  modalRowSelected: {
    color: colors.accent,
    fontWeight: '700',
  },
  staticValue: {
    color: colors.text,
    fontSize: fontSizes.body,
    paddingVertical: spacing.sm,
  },
  overlay: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  overlayTitle: {
    color: colors.text,
    fontSize: fontSizes.title,
    textAlign: 'center',
    marginBottom: spacing.xl,
    lineHeight: 30,
  },
  overlayProgress: {
    color: colors.accent,
    fontSize: fontSizes.hero,
    fontStyle: 'italic',
    fontWeight: '700',
    marginBottom: spacing.xl,
  },
  cancelButton: {
    alignItems: 'center',
  },
  cancelLabel: {
    color: colors.muted,
    fontSize: fontSizes.small,
    marginTop: spacing.xs,
  },
});
