import React, { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable, { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { router } from 'expo-router';
import dayjs from 'dayjs';
import { SHAPE, TYPE, hardShadow, tagColor, useSketchTheme } from '@/constants/theme';
import { Task, formatDuration, trackedSecondsFor, useTaskStore } from '@/store/tasksStore';
import { CalendarEvent } from '@/store/calendarStore';
import { useUiStore } from '@/store/uiStore';
import { Checkbox, Doodle, SectionLabel, SketchButton, StickyNote, T } from './sketch';

const timeOf = (iso: string) => dayjs(iso).format('h:mm');
const ampm = (iso: string) => dayjs(iso).format('A');

/** Small grey line under a task title: place, steps done, tracked time. */
function Meta({ task }: { task: Task }) {
  const { c } = useSketchTheme();
  const logs = useTaskStore((s) => s.timeLogs);
  const tracked = trackedSecondsFor(logs, task.id) / 60;
  const steps = task.subtasks.length ? `${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} steps` : null;
  const parts = [steps, tracked >= 1 ? `${formatDuration(tracked)} tracked` : null, task.seriesId ? 'repeats' : null].filter(Boolean);
  if (!task.location && !parts.length) return null;
  return (
    <View style={styles.meta}>
      {task.location ? (
        <View style={styles.metaItem}>
          <Doodle name="pin" color={c.markerText} size={14} strokeWidth={2} />
          <Text style={[TYPE.small, { color: c.inkFaded }]} numberOfLines={1}>
            {task.location}
          </Text>
        </View>
      ) : null}
      {parts.length ? <Text style={[TYPE.small, { color: c.inkFaded }]}>{parts.join(' · ')}</Text> : null}
    </View>
  );
}

export function TaskRow({ task, tilt = 0, showDay = false }: { task: Task; tilt?: number; showDay?: boolean }) {
  const { c, dark } = useSketchTheme();
  const tags = useTaskStore((s) => s.tags);
  const { openEditTask, toggleComplete, deleteTask, restoreTasks } = useTaskStore.getState();
  const showToast = useUiStore((s) => s.showToast);
  const swipe = useRef<SwipeableMethods>(null);
  const tag = tags.find((t) => t.id === task.tagId);
  const missed = !task.completed && !task.isInbox && dayjs(task.end).isBefore(dayjs());

  const remove = async () => {
    swipe.current?.close();
    const ids = await deleteTask(task.id, 'one');
    showToast(`Deleted ${task.title}`, 'Undo', () => restoreTasks(ids));
  };

  return (
    <Swipeable
      ref={swipe}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={`Delete ${task.title}`} style={styles.stampWrap}>
          <View style={[styles.stamp, { borderColor: c.marker }]}>
            <Text style={[TYPE.heading, { color: c.markerText }]}>Delete</Text>
          </View>
        </Pressable>
      )}
    >
      <View style={[styles.rowOuter, tilt ? { transform: [{ rotate: `${tilt}deg` }] } : null]}>
        <View style={[styles.card, SHAPE.card, { backgroundColor: c.card, borderColor: c.ink }, !task.completed && hardShadow(c.shadow, 3)]}>
          {tag ? <View style={[styles.tagEdge, { backgroundColor: tagColor(tag.color, dark) }]} /> : null}
          <Checkbox checked={task.completed} onToggle={() => toggleComplete(task.id)} label={`${task.completed ? 'Mark not done' : 'Mark done'}: ${task.title}`} />
          <Pressable
            style={styles.main}
            onPress={() => openEditTask(task.id)}
            accessibilityRole="button"
            accessibilityLabel={task.isInbox ? `${task.title}, in the inbox` : `${task.title}, ${dayjs(task.start).format('h:mm A')} to ${dayjs(task.end).format('h:mm A')}${missed ? ', missed' : ''}`}
            accessibilityHint="Opens the task to edit"
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[TYPE.body, { color: task.completed ? c.inkFaded : c.ink }, task.completed && { textDecorationLine: 'line-through', textDecorationColor: c.marker }]}
                numberOfLines={2}
              >
                {task.title}
              </Text>
              <Meta task={task} />
            </View>
            {task.isInbox ? (
              <View style={styles.time}>
                <Doodle name="inbox" color={c.inkFaded} size={20} />
              </View>
            ) : (
              <View style={styles.time}>
                <Text style={[TYPE.label, { color: c.ink, fontVariant: ['tabular-nums'] }]}>{showDay ? dayjs(task.start).format('ddd') : timeOf(task.start)}</Text>
                <Text style={[TYPE.small, { color: missed ? c.markerText : c.inkFaded }]}>{missed ? 'missed' : showDay ? timeOf(task.start) + ampm(task.start).toLowerCase() : ampm(task.start)}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </Swipeable>
  );
}

export function EventRow({ event }: { event: CalendarEvent }) {
  const { c } = useSketchTheme();
  return (
    <View
      style={[styles.event, SHAPE.small, { borderColor: c.inkFaded, backgroundColor: c.calendar }]}
      accessible
      accessibilityLabel={`${event.title}, from ${event.calendarTitle}, ${event.allDay ? 'all day' : `${dayjs(event.start).format('h:mm A')} to ${dayjs(event.end).format('h:mm A')}`}`}
    >
      <View style={[styles.eventDot, { backgroundColor: event.color }]} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[TYPE.body, { color: c.ink }]} numberOfLines={1}>
          {event.title}
        </Text>
        <Text style={[TYPE.small, { color: c.inkFaded }]} numberOfLines={1}>
          {event.calendarTitle}
        </Text>
      </View>
      <Text style={[TYPE.label, { color: c.inkFaded }]}>{event.allDay ? 'All day' : dayjs(event.start).format('h:mm A')}</Text>
    </View>
  );
}

/** The task running right now, on a taped sticky note with a Focus button. */
export function LiveNote({ task }: { task: Task }) {
  const left = Math.max(0, dayjs(task.end).diff(dayjs(), 'minute'));
  const { openEditTask } = useTaskStore.getState();
  return (
    <StickyNote style={{ marginTop: 4 }}>
      <Pressable onPress={() => openEditTask(task.id)} accessibilityRole="button" accessibilityHint="Opens the task to edit">
        <T v="title" numberOfLines={2}>
          {task.title}
        </T>
        <T tone="faded">{`${dayjs(task.start).format('h:mm')} – ${dayjs(task.end).format('h:mm A')} · ${formatDuration(left)} left`}</T>
      </Pressable>
      <SketchButton label="Focus on this" icon="arrowRight" kind="primary" compact style={{ marginTop: 12 }} onPress={() => router.push({ pathname: '/focus', params: { taskId: String(task.id) } })} />
    </StickyNote>
  );
}

type Item = { kind: 'task'; task: Task; at: string } | { kind: 'event'; event: CalendarEvent; at: string };

/** Tasks and calendar events for one day, mixed in time order. */
export function DayList({ tasks, events, grouped = false, emptyText }: { tasks: Task[]; events: CalendarEvent[]; grouped?: boolean; emptyText: string }) {
  const now = dayjs();
  const sortItems = (items: Item[]) => items.sort((a, b) => dayjs(a.at).diff(dayjs(b.at)));
  const all: Item[] = sortItems([...tasks.map((t) => ({ kind: 'task' as const, task: t, at: t.start })), ...events.map((e) => ({ kind: 'event' as const, event: e, at: e.start }))]);

  const render = (items: Item[]) =>
    items.map((item, i) =>
      item.kind === 'task' ? <TaskRow key={`t${item.task.id}`} task={item.task} tilt={i % 4 === 2 ? -0.6 : 0} /> : <EventRow key={`e${item.event.id}`} event={item.event} />
    );

  if (!all.length) return <T tone="faded" style={{ paddingVertical: 12 }}>{emptyText}</T>;
  if (!grouped) return <View style={styles.list}>{render(all)}</View>;

  const live = tasks.filter((t) => !t.completed && dayjs(t.start).isBefore(now) && dayjs(t.end).isAfter(now));
  const upcoming = all.filter((i) => (i.kind === 'task' ? !i.task.completed && !live.includes(i.task) && dayjs(i.task.end).isAfter(now) : dayjs(i.event.end).isAfter(now)));
  const missed = tasks.filter((t) => !t.completed && dayjs(t.end).isBefore(now));
  const done = tasks.filter((t) => t.completed);
  const pastEvents = events.filter((e) => !dayjs(e.end).isAfter(now));

  return (
    <View>
      {live.length ? (
        <>
          <SectionLabel>Live now</SectionLabel>
          <View style={styles.list}>
            {live.map((t) => (
              <LiveNote key={t.id} task={t} />
            ))}
          </View>
        </>
      ) : null}
      {upcoming.length ? (
        <>
          <SectionLabel>Upcoming</SectionLabel>
          <View style={styles.list}>{render(upcoming)}</View>
        </>
      ) : null}
      {missed.length ? (
        <>
          <SectionLabel>Earlier, not done</SectionLabel>
          <View style={styles.list}>{render(missed.map((t) => ({ kind: 'task' as const, task: t, at: t.start })))}</View>
        </>
      ) : null}
      {done.length || pastEvents.length ? (
        <>
          <SectionLabel>Done</SectionLabel>
          <View style={styles.list}>
            {render(sortItems([...done.map((t) => ({ kind: 'task' as const, task: t, at: t.start })), ...pastEvents.map((e) => ({ kind: 'event' as const, event: e, at: e.start }))]))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  rowOuter: { paddingRight: 4, paddingBottom: 3 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 2, paddingLeft: 6, paddingRight: 12, paddingVertical: 6, overflow: 'hidden' },
  tagEdge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  time: { alignItems: 'flex-end', minWidth: 44 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2, alignItems: 'center' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: 180 },
  stampWrap: { justifyContent: 'center', paddingHorizontal: 14 },
  stamp: { borderWidth: 2.5, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '-6deg' }], borderTopLeftRadius: 8, borderTopRightRadius: 4, borderBottomRightRadius: 10, borderBottomLeftRadius: 5 },
  event: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderStyle: 'dashed', paddingHorizontal: 12, paddingVertical: 8, minHeight: 52 },
  eventDot: { width: 10, height: 10, borderRadius: 5 },
});
