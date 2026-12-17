import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';
import dayjs from 'dayjs';
import { FONT, TYPE, useSketchTheme } from '@/constants/theme';
import { useTaskStore } from '@/store/tasksStore';
import { eventsOnDay, useCalendarStore } from '@/store/calendarStore';
import { Doodle, MarkerCircle, Screen, SectionLabel, T } from '@/components/sketch';
import { DayList, TaskRow } from '@/components/TaskList';
import FloatingAddButton from '@/components/FloatingButton';

type DayCellProps = {
  date?: DateData;
  state?: string;
  marking?: { marked?: boolean };
  onPress?: (date: DateData) => void;
  selected: string;
};

function DayCell({ date, state, marking, onPress, selected }: DayCellProps) {
  const { c } = useSketchTheme();
  if (!date) return <View style={styles.cell} />;
  const isSelected = date.dateString === selected;
  const isToday = state === 'today';
  const faded = state === 'disabled' || dayjs(date.dateString).isBefore(dayjs(), 'day');
  return (
    <Pressable
      onPress={() => onPress?.(date)}
      style={styles.cell}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={`${dayjs(date.dateString).format('dddd D MMMM')}${marking?.marked ? ', has tasks' : ''}`}
    >
      {isSelected && (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <MarkerCircle color={c.marker} width={46} height={40} strokeWidth={3} />
        </View>
      )}
      <Text
        style={{
          fontFamily: isSelected || isToday ? FONT.head : FONT.body,
          fontSize: 17,
          color: isSelected ? c.markerText : isToday ? c.ballpoint : c.ink,
          opacity: faded && !isSelected ? 0.5 : 1,
        }}
      >
        {date.day}
      </Text>
      <View style={[styles.dot, { backgroundColor: marking?.marked ? c.ballpoint : 'transparent' }]} />
    </Pressable>
  );
}

export default function Plan() {
  const { c, dark } = useSketchTheme();
  const tasks = useTaskStore((s) => s.tasks);
  const events = useCalendarStore((s) => s.events);
  const [selected, setSelected] = useState(dayjs().format('YYYY-MM-DD'));
  const [showInbox, setShowInbox] = useState(true);

  const inbox = tasks.filter((t) => t.isInbox && !t.completed);
  const scheduled = tasks.filter((t) => !t.isInbox);
  const day = dayjs(selected);
  const dayTasks = scheduled.filter((t) => dayjs(t.start).isSame(day, 'day'));
  const dayEvents = eventsOnDay(events, day);

  const marked: Record<string, { marked: boolean }> = {};
  scheduled.forEach((t) => (marked[dayjs(t.start).format('YYYY-MM-DD')] = { marked: true }));
  events.forEach((e) => (marked[dayjs(e.start).format('YYYY-MM-DD')] = { marked: true }));

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <T v="label" tone="marker">
          Plan ahead
        </T>
        <Calendar
          key={dark ? 'night' : 'paper'}
          current={selected}
          firstDay={1}
          enableSwipeMonths
          markedDates={marked}
          onDayPress={(d: DateData) => setSelected(d.dateString)}
          dayComponent={(props: Omit<DayCellProps, 'selected'>) => <DayCell {...props} selected={selected} />}
          renderArrow={(direction: 'left' | 'right') => <Doodle name={direction === 'left' ? 'chevronLeft' : 'chevronRight'} color={c.ink} size={24} />}
          theme={{
            calendarBackground: 'transparent',
            monthTextColor: c.ink,
            textMonthFontFamily: FONT.head,
            textMonthFontSize: 20,
            textDayHeaderFontFamily: FONT.label,
            textSectionTitleColor: c.inkFaded,
            arrowColor: c.ink,
          }}
          style={{ marginHorizontal: -8 }}
        />

        {inbox.length ? (
          <View>
            <SectionLabel
              right={
                <Pressable onPress={() => setShowInbox((v) => !v)} hitSlop={10} accessibilityRole="button" accessibilityState={{ expanded: showInbox }} style={styles.toggle}>
                  <Text style={[TYPE.label, { color: c.ballpoint }]}>{showInbox ? 'Hide' : 'Show'}</Text>
                </Pressable>
              }
            >
              {`Inbox · ${inbox.length} without a time`}
            </SectionLabel>
            {showInbox && (
              <View style={{ gap: 10 }}>
                <T v="small" tone="faded">
                  Tap one and pick a day to schedule it.
                </T>
                {inbox.map((t) => (
                  <TaskRow key={t.id} task={t} />
                ))}
              </View>
            )}
          </View>
        ) : null}

        <SectionLabel>{`${day.format('ddd D MMM')} · ${dayTasks.length} ${dayTasks.length === 1 ? 'task' : 'tasks'}`}</SectionLabel>
        <DayList tasks={dayTasks} events={dayEvents} emptyText="Nothing on this day yet. Tap + to plan something." />
      </ScrollView>
      <FloatingAddButton day={selected} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 120 },
  cell: { width: 46, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  toggle: { minHeight: 32, justifyContent: 'center' },
});
