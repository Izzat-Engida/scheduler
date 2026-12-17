import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import dayjs from 'dayjs';
import { TYPE, useSketchTheme } from '@/constants/theme';
import { habitStreak, todayKey, useTaskStore } from '@/store/tasksStore';
import { eventsOnDay, useCalendarStore } from '@/store/calendarStore';
import { useUiStore } from '@/store/uiStore';
import { getSetting, setSetting } from '@/database/db';
import { Card, Chip, Doodle, HatchBar, IconButton, Screen, SectionLabel, SketchButton, Squiggle, T } from '@/components/sketch';
import { DayList } from '@/components/TaskList';
import FloatingAddButton from '@/components/FloatingButton';
import BrandMark from '@/components/BrandMark';

const ROLLOVER_KEY = 'rollover_dismissed';

function Rollover() {
  const tasks = useTaskStore((s) => s.tasks);
  const { moveToToday } = useTaskStore.getState();
  const showToast = useUiStore((s) => s.showToast);
  const [dismissed, setDismissed] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    getSetting(ROLLOVER_KEY).then(setDismissed);
  }, []);

  const startOfToday = dayjs().startOf('day');
  const leftover = tasks.filter(
    (t) => !t.completed && !t.isInbox && dayjs(t.end).isBefore(startOfToday) && dayjs(t.start).isAfter(startOfToday.subtract(7, 'day'))
  );
  if (dismissed === undefined || dismissed === todayKey() || !leftover.length) return null;

  const dismiss = () => {
    setDismissed(todayKey());
    setSetting(ROLLOVER_KEY, todayKey());
  };

  return (
    <Card style={{ marginTop: 18, gap: 8 }} tilt={0.5}>
      <T v="heading">{leftover.length === 1 ? '1 task from earlier wasn’t done' : `${leftover.length} tasks from earlier weren’t done`}</T>
      <T tone="faded" numberOfLines={3}>
        {leftover
          .slice(0, 3)
          .map((t) => `${t.title} (${dayjs(t.start).format('ddd')})`)
          .join(', ')}
        {leftover.length > 3 ? ` and ${leftover.length - 3} more` : ''}
      </T>
      <View style={styles.row}>
        <SketchButton
          label="Move to today"
          kind="primary"
          compact
          style={{ flex: 1 }}
          onPress={async () => {
            await moveToToday(leftover.map((t) => t.id));
            showToast(`Moved ${leftover.length} ${leftover.length === 1 ? 'task' : 'tasks'} to today`);
          }}
        />
        <SketchButton label="Leave them" compact style={{ flex: 1 }} onPress={dismiss} />
      </View>
    </Card>
  );
}

function Habits() {
  const { c } = useSketchTheme();
  const habits = useTaskStore((s) => s.habits);
  const habitDays = useTaskStore((s) => s.habitDays);
  const { toggleHabitToday, addHabit } = useTaskStore.getState();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const today = todayKey();

  const submit = async () => {
    if (name.trim()) await addHabit(name);
    setName('');
    setAdding(false);
  };

  return (
    <View>
      <SectionLabel right={<IconButton icon="plus" label="Add a habit" size={20} onPress={() => setAdding(true)} />}>Habits</SectionLabel>
      <View style={styles.wrap}>
        {habits.map((h) => {
          const days = habitDays[h.id] ?? [];
          const streak = habitStreak(days);
          return <Chip key={h.id} label={streak ? `${h.name} · ${streak}` : h.name} icon={streak ? 'flame' : undefined} selected={days.includes(today)} onPress={() => toggleHabitToday(h.id)} />;
        })}
        {!habits.length && !adding ? <T tone="faded">Small things you do every day, like reading or a walk. Tap + to add one.</T> : null}
      </View>
      {adding && (
        <View style={[styles.addHabit, { borderBottomColor: c.ballpoint }]}>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder="Read 20 pages"
            placeholderTextColor={c.inkFaded}
            onSubmitEditing={submit}
            onBlur={() => !name.trim() && setAdding(false)}
            returnKeyType="done"
            accessibilityLabel="Habit name"
            style={[TYPE.body, { flex: 1, color: c.ink, minHeight: 44 }]}
          />
          <SketchButton label="Add" compact onPress={submit} />
        </View>
      )}
    </View>
  );
}

export default function Home() {
  const { c } = useSketchTheme();
  const tasks = useTaskStore((s) => s.tasks);
  const events = useCalendarStore((s) => s.events);
  const now = dayjs();
  const today = tasks.filter((t) => !t.isInbox && dayjs(t.start).isSame(now, 'day'));
  const todayEvents = eventsOnDay(events, now);
  const done = today.filter((t) => t.completed).length;

  const progressText = !today.length
    ? 'Nothing planned yet.'
    : done === today.length
      ? `All ${today.length} done. Nice work.`
      : `${done} of ${today.length} done. Keep going.`;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <BrandMark compact />
          <IconButton icon="gear" label="Settings" onPress={() => router.push('/settings')} />
        </View>
        <T v="label" tone="marker" style={{ marginTop: 14 }}>
          {now.format('dddd, D MMMM')}
        </T>
        <View style={{ alignSelf: 'flex-start' }}>
          <T v="display" accessibilityRole="header">
            Today
          </T>
          <Squiggle color={c.marker} width={110} />
        </View>
        <View style={{ marginTop: 14, gap: 6 }}>
          <HatchBar value={today.length ? done / today.length : 0} />
          <T tone="faded">{progressText}</T>
        </View>

        <Rollover />
        <Habits />
        <DayList tasks={today} events={todayEvents} grouped emptyText="A blank page. Tap + to add your first block." />
        {!today.length && !todayEvents.length ? (
          <View style={styles.empty}>
            <Doodle name="sun" color={c.inkFaded} size={40} />
          </View>
        ) : null}
      </ScrollView>
      <FloatingAddButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addHabit: { flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 2, marginTop: 10 },
  empty: { alignItems: 'center', paddingTop: 12 },
});
