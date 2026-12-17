import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import dayjs from 'dayjs';
import { FONT, Palette, SHAPE, TYPE, hardShadow, useSketchTheme } from '@/constants/theme';
import { Chip, Doodle, IconButton, SketchButton, T } from './index';
import { MarkerCircle } from './Doodle';

/** Card that floats over the sheet's content; used by the pickers below. */
function PanelCard({ title, children, onCancel, onDone, doneLabel = 'Set', doneDisabled }: { title: string; children: React.ReactNode; onCancel: () => void; onDone: () => void; doneLabel?: string; doneDisabled?: boolean }) {
  const { c } = useSketchTheme();
  return (
    <View style={[styles.overlay, { backgroundColor: c.dim }]}>
      <View style={[styles.card, SHAPE.card, { backgroundColor: c.card, borderColor: c.ink }, hardShadow(c.shadow, 4)]}>
        <ScrollView contentContainerStyle={{ gap: 12 }} keyboardShouldPersistTaps="handled" bounces={false}>
          <T v="heading" accessibilityRole="header">
            {title}
          </T>
          {children}
          <View style={styles.row}>
            <SketchButton label="Cancel" compact onPress={onCancel} style={{ flex: 1 }} />
            <SketchButton label={doneLabel} kind="primary" compact onPress={onDone} disabled={doneDisabled} style={{ flex: 1 }} />
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

/* ---------------- date ---------------- */

export function DatePanel({ value, onDone, onCancel, title = 'Pick a day' }: { value: string; onDone: (day: string) => void; onCancel: () => void; title?: string }) {
  const { c } = useSketchTheme();
  const [picked, setPicked] = useState(value);
  const [month, setMonth] = useState(dayjs(value).startOf('month'));
  const lead = (month.day() + 6) % 7; // Monday first
  const cells: (dayjs.Dayjs | null)[] = [...Array(lead).fill(null), ...Array.from({ length: month.daysInMonth() }, (_, i) => month.date(i + 1))];
  while (cells.length % 7) cells.push(null);

  return (
    <PanelCard title={title} onCancel={onCancel} onDone={() => onDone(picked)}>
      <View style={styles.monthHead}>
        <IconButton icon="chevronLeft" label="Previous month" onPress={() => setMonth((m) => m.subtract(1, 'month'))} />
        <Text style={[TYPE.heading, { color: c.ink }]}>{month.format('MMMM YYYY')}</Text>
        <IconButton icon="chevronRight" label="Next month" onPress={() => setMonth((m) => m.add(1, 'month'))} />
      </View>
      <View style={styles.week}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Text key={i} style={[TYPE.label, styles.dayCell, { color: c.inkFaded, height: 24 }]}>
            {d}
          </Text>
        ))}
      </View>
      <View style={styles.week}>
        {cells.map((d, i) => {
          if (!d) return <View key={`x${i}`} style={styles.dayCell} />;
          const key = d.format('YYYY-MM-DD');
          const selected = key === picked;
          const today = d.isSame(dayjs(), 'day');
          const past = d.isBefore(dayjs(), 'day');
          return (
            <Pressable
              key={key}
              onPress={() => setPicked(key)}
              style={styles.dayCell}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={d.format('dddd D MMMM')}
            >
              {selected && (
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <MarkerCircle color={c.marker} width={42} height={40} strokeWidth={3} />
                </View>
              )}
              <Text style={{ fontFamily: selected || today ? FONT.head : FONT.body, fontSize: 17, color: selected ? c.markerText : today ? c.ballpoint : c.ink, opacity: past && !selected ? 0.45 : 1 }}>{d.date()}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.wrap}>
        <Chip label="Today" onPress={() => { setPicked(dayjs().format('YYYY-MM-DD')); setMonth(dayjs().startOf('month')); }} />
        <Chip label="Next week" onPress={() => { const d = dayjs().add(7, 'day'); setPicked(d.format('YYYY-MM-DD')); setMonth(d.startOf('month')); }} />
      </View>
    </PanelCard>
  );
}

/* ---------------- time ---------------- */

type TimeValue = { hour: number; minute: number; dayOffset: number };

/**
 * Hours and minutes as big tappable cells, no scrolling wheels.
 * With `allowNextDay`, it can also put the time on the following day (for an end time after midnight).
 */
export function TimePanel({
  title,
  value,
  onDone,
  onCancel,
  allowNextDay = false,
  describe,
  validate,
}: {
  title: string;
  value: TimeValue;
  onDone: (v: TimeValue) => void;
  onCancel: () => void;
  allowNextDay?: boolean;
  describe?: (v: TimeValue) => string;
  validate?: (v: TimeValue) => string | null;
}) {
  const { c } = useSketchTheme();
  const [v, setV] = useState(value);
  const pm = v.hour >= 12;
  const h12 = v.hour % 12 === 0 ? 12 : v.hour % 12;
  const setHour12 = (h: number) => setV((x) => ({ ...x, hour: (h % 12) + (x.hour >= 12 ? 12 : 0) }));
  const setPm = (isPm: boolean) => setV((x) => ({ ...x, hour: (x.hour % 12) + (isPm ? 12 : 0) }));
  const error = validate?.(v) ?? null;
  const label = dayjs().hour(v.hour).minute(v.minute).format('h:mm A');

  return (
    <PanelCard title={title} onCancel={onCancel} onDone={() => onDone(v)} doneDisabled={!!error}>
      <View style={styles.bigTime}>
        <Text style={{ fontFamily: FONT.head, fontSize: 44, color: c.ink, fontVariant: ['tabular-nums'] }} accessibilityLiveRegion="polite">
          {label}
        </Text>
        {describe ? <T tone="faded">{describe(v)}</T> : null}
        {error ? <T v="small" tone="marker">{error}</T> : null}
      </View>

      <T v="label" tone="faded">
        Hour
      </T>
      <View style={styles.grid}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <Cell key={h} label={String(h)} selected={h12 === h} onPress={() => setHour12(h)} c={c} />
        ))}
      </View>
      <View style={styles.row}>
        <Chip label="AM" selected={!pm} onPress={() => setPm(false)} />
        <Chip label="PM" selected={pm} onPress={() => setPm(true)} />
      </View>

      <T v="label" tone="faded">
        Minute
      </T>
      <View style={styles.grid}>
        {Array.from({ length: 12 }, (_, i) => i * 5).map((m) => (
          <Cell key={m} label={`:${String(m).padStart(2, '0')}`} selected={v.minute === m} onPress={() => setV((x) => ({ ...x, minute: m }))} c={c} />
        ))}
      </View>

      {allowNextDay ? (
        <View style={styles.row}>
          <Chip label="Same day" selected={v.dayOffset === 0} onPress={() => setV((x) => ({ ...x, dayOffset: 0 }))} />
          <Chip label="Next day" selected={v.dayOffset === 1} onPress={() => setV((x) => ({ ...x, dayOffset: 1 }))} />
        </View>
      ) : null}
    </PanelCard>
  );
}

function Cell({ label, selected, onPress, c }: { label: string; selected: boolean; onPress: () => void; c: Palette }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.cell,
        SHAPE.small,
        { borderColor: c.ink, backgroundColor: selected ? c.postit : c.card, opacity: pressed ? 0.7 : 1 },
        selected && hardShadow(c.shadow, 2),
      ]}
    >
      <Text style={{ fontFamily: selected ? FONT.head : FONT.body, fontSize: 17, color: c.ink }}>{label}</Text>
    </Pressable>
  );
}

/* ---------------- minutes (focus length) ---------------- */

/** Pick a length in minutes: step by 5 or type a number. Range 5 to 240. */
export function MinutesStepper({ value, onChange }: { value: number; onChange: (m: number) => void }) {
  const { c } = useSketchTheme();
  const [text, setText] = useState(String(value));
  const clamp = (n: number) => Math.min(240, Math.max(5, Math.round(n)));
  const commit = (n: number) => {
    const m = clamp(n);
    onChange(m);
    setText(String(m));
  };
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => commit(value - 5)} accessibilityRole="button" accessibilityLabel="5 minutes less" style={[styles.stepBtn, SHAPE.small, { borderColor: c.ink, backgroundColor: c.card }]}>
        <Text style={[TYPE.heading, { color: c.ink }]}>−5</Text>
      </Pressable>
      <View style={[styles.stepField, { borderBottomColor: c.ink }]}>
        <TextInput
          value={text}
          onChangeText={(t) => setText(t.replace(/[^0-9]/g, ''))}
          onEndEditing={() => commit(Number(text) || value)}
          onSubmitEditing={() => commit(Number(text) || value)}
          keyboardType="number-pad"
          returnKeyType="done"
          maxLength={3}
          accessibilityLabel="Minutes"
          style={{ fontFamily: FONT.head, fontSize: 26, color: c.ink, textAlign: 'center', minWidth: 56, paddingVertical: 2 }}
        />
        <Text style={[TYPE.body, { color: c.inkFaded }]}>min</Text>
      </View>
      <Pressable onPress={() => commit(value + 5)} accessibilityRole="button" accessibilityLabel="5 minutes more" style={[styles.stepBtn, SHAPE.small, { borderColor: c.ink, backgroundColor: c.card }]}>
        <Text style={[TYPE.heading, { color: c.ink }]}>+5</Text>
      </Pressable>
      <Doodle name="clock" color={c.inkFaded} size={20} />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center', padding: 14 },
  card: { borderWidth: 2, padding: 16, maxHeight: '100%' },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  week: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center', textAlign: 'center' },
  bigTime: { alignItems: 'center', gap: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { width: '15%', flexGrow: 1, minHeight: 44, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { minWidth: 52, minHeight: 44, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepField: { flexDirection: 'row', alignItems: 'baseline', gap: 4, borderBottomWidth: 2 },
});
