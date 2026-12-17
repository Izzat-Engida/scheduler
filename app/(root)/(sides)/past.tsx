import React, { useRef } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import Swipeable, { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import dayjs from 'dayjs';
import { SHAPE, TYPE, tagColor, useSketchTheme } from '@/constants/theme';
import { Task, formatDuration, trackedSecondsFor, useTaskStore } from '@/store/tasksStore';
import { useUiStore } from '@/store/uiStore';
import { Doodle, Screen, Squiggle, T } from '@/components/sketch';

function ArchiveRow({ task, tilt }: { task: Task; tilt: number }) {
  const { c, dark } = useSketchTheme();
  const logs = useTaskStore((s) => s.timeLogs);
  const tags = useTaskStore((s) => s.tags);
  const { openEditTask, deleteTask, restoreTasks } = useTaskStore.getState();
  const showToast = useUiStore((s) => s.showToast);
  const swipe = useRef<SwipeableMethods>(null);
  const tag = tags.find((t) => t.id === task.tagId);
  const planned = dayjs(task.end).diff(dayjs(task.start), 'minute');
  const tracked = trackedSecondsFor(logs, task.id) / 60;

  const remove = async () => {
    swipe.current?.close();
    const ids = await deleteTask(task.id, 'one');
    showToast(`Deleted ${task.title}`, 'Undo', () => restoreTasks(ids));
  };

  return (
    <Swipeable
      ref={swipe}
      friction={2}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={`Delete ${task.title}`} style={styles.stampWrap}>
          <View style={[styles.stamp, { borderColor: c.marker }]}>
            <Text style={[TYPE.heading, { color: c.markerText }]}>Delete</Text>
          </View>
        </Pressable>
      )}
    >
      <Pressable
        onPress={() => openEditTask(task.id)}
        accessibilityRole="button"
        accessibilityLabel={`${task.title}, ${task.completed ? 'done' : 'missed'}, ${dayjs(task.start).format('h:mm A')} to ${dayjs(task.end).format('h:mm A')}`}
        style={[styles.card, SHAPE.card, { backgroundColor: c.card, borderColor: c.ink, transform: [{ rotate: `${tilt}deg` }] }]}
      >
        {tag ? <View style={[styles.tagEdge, { backgroundColor: tagColor(tag.color, dark) }]} /> : null}
        <View style={styles.status}>{task.completed ? <Doodle name="tick" color={c.marker} size={24} strokeWidth={3} /> : <Doodle name="close" color={c.inkFaded} size={18} />}</View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T numberOfLines={2} style={!task.completed ? { color: c.inkFaded } : undefined}>
            {task.title}
          </T>
          <T v="small" tone="faded">
            {`${dayjs(task.start).format('h:mm')} – ${dayjs(task.end).format('h:mm A')}`}
            {tracked >= 1 ? ` · planned ${formatDuration(planned)}, took ${formatDuration(tracked)}` : ''}
          </T>
          {task.location ? (
            <View style={styles.meta}>
              <Doodle name="pin" color={c.markerText} size={14} strokeWidth={2} />
              <T v="small" tone="faded" numberOfLines={1}>
                {task.location}
              </T>
            </View>
          ) : null}
        </View>
        {!task.completed ? (
          <T v="label" tone="marker">
            missed
          </T>
        ) : null}
      </Pressable>
    </Swipeable>
  );
}

export default function Archive() {
  const { c } = useSketchTheme();
  const tasks = useTaskStore((s) => s.tasks);
  const now = dayjs();

  const past = tasks.filter((t) => !t.isInbox && (dayjs(t.end).isBefore(now) || (t.completed && !dayjs(t.start).isAfter(now.endOf('day'))))).sort((a, b) => dayjs(b.start).diff(dayjs(a.start)));

  const groups: Record<string, Task[]> = {};
  past.forEach((t) => {
    (groups[dayjs(t.start).format('YYYY-MM-DD')] ??= []).push(t);
  });
  const sections = Object.keys(groups).map((key) => {
    const d = dayjs(key);
    const title = d.isSame(now, 'day') ? 'Today' : d.isSame(now.subtract(1, 'day'), 'day') ? 'Yesterday' : d.format('ddd D MMMM');
    const data = groups[key];
    return { title, data, done: data.filter((t) => t.completed).length };
  });

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={{ marginBottom: 6 }}>
            <T v="label" tone="marker">
              What you did
            </T>
            <View style={{ alignSelf: 'flex-start' }}>
              <T v="display" accessibilityRole="header">
                Archive
              </T>
              <Squiggle color={c.marker} width={130} />
            </View>
            <T v="small" tone="faded" style={{ marginTop: 8 }}>
              Swipe left on a task to delete it.
            </T>
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHead} accessibilityRole="header">
            <T v="heading">{section.title}</T>
            <View style={[styles.dashed, { borderColor: c.inkFaded }]} />
            <T v="label" tone="faded">{`${section.done}/${section.data.length} done`}</T>
          </View>
        )}
        renderItem={({ item, index }) => <ArchiveRow task={item} tilt={index % 3 === 1 ? -0.5 : 0} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Doodle name="archive" color={c.inkFaded} size={48} />
            <T tone="faded">Finished and past tasks will collect here.</T>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 22, marginBottom: 10 },
  dashed: { flex: 1, borderTopWidth: 1.5, borderStyle: 'dashed', opacity: 0.5 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, paddingHorizontal: 12, paddingVertical: 10, minHeight: 56, overflow: 'hidden' },
  tagEdge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  status: { width: 26, alignItems: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  stampWrap: { justifyContent: 'center', paddingHorizontal: 14 },
  stamp: { borderWidth: 2.5, paddingHorizontal: 10, paddingVertical: 4, transform: [{ rotate: '-6deg' }], borderTopLeftRadius: 8, borderTopRightRadius: 4, borderBottomRightRadius: 10, borderBottomLeftRadius: 5 },
  empty: { alignItems: 'center', gap: 10, paddingTop: 60 },
});
