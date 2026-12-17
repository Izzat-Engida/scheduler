import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import dayjs from 'dayjs';
import { FONT, SHAPE, TYPE, tagColor, useSketchTheme } from '@/constants/theme';
import { Task, formatDuration, habitStreak, useTaskStore } from '@/store/tasksStore';
import { Card, Doodle, Screen, SectionLabel, Squiggle, T } from '@/components/sketch';

const plannedMin = (t: Task) => Math.max(0, dayjs(t.end).diff(dayjs(t.start), 'minute'));

/** Days in a row on which every planned task was done (today counts once it is complete). */
function dayStreak(tasks: Task[]) {
  const byDay: Record<string, { total: number; done: number }> = {};
  tasks
    .filter((t) => !t.isInbox)
    .forEach((t) => {
      const k = dayjs(t.start).format('YYYY-MM-DD');
      byDay[k] ??= { total: 0, done: 0 };
      byDay[k].total += 1;
      if (t.completed) byDay[k].done += 1;
    });
  const full = (d: dayjs.Dayjs) => {
    const x = byDay[d.format('YYYY-MM-DD')];
    return !!x && x.total > 0 && x.done === x.total;
  };
  let cursor = dayjs();
  if (!full(cursor)) cursor = cursor.subtract(1, 'day');
  let streak = 0;
  while (full(cursor) && streak < 366) {
    streak += 1;
    cursor = cursor.subtract(1, 'day');
  }
  return streak;
}

export default function Stats() {
  const { c, dark } = useSketchTheme();
  const tasks = useTaskStore((s) => s.tasks);
  const logs = useTaskStore((s) => s.timeLogs);
  const tags = useTaskStore((s) => s.tags);
  const habits = useTaskStore((s) => s.habits);
  const habitDays = useTaskStore((s) => s.habitDays);

  const now = dayjs();
  const monday = now.subtract((now.day() + 6) % 7, 'day').startOf('day');
  const week = Array.from({ length: 7 }, (_, i) => monday.add(i, 'day'));
  const weekEnd = monday.add(7, 'day');
  const inWeek = (iso: string) => !dayjs(iso).isBefore(monday) && dayjs(iso).isBefore(weekEnd);

  const weekTasks = tasks.filter((t) => !t.isInbox && inWeek(t.start));
  const weekLogs = logs.filter((l) => inWeek(l.started_at));
  const done = weekTasks.filter((t) => t.completed).length;
  const plannedTotal = weekTasks.reduce((sum, t) => sum + plannedMin(t), 0);
  const trackedTotal = weekLogs.reduce((sum, l) => sum + l.seconds, 0) / 60;

  const perDay = week.map((d) => weekLogs.filter((l) => dayjs(l.started_at).isSame(d, 'day')).reduce((sum, l) => sum + l.seconds, 0) / 60);
  const maxDay = Math.max(60, ...perDay);

  const taskById = Object.fromEntries(tasks.map((t) => [t.id, t]));
  const tagRows = [...tags.map((t) => ({ id: t.id as number | null, name: t.name, color: tagColor(t.color, dark) })), { id: null, name: 'No tag', color: c.inkFaded }]
    .map((tag) => {
      const tracked = weekLogs.filter((l) => (l.task_id ? taskById[l.task_id]?.tagId ?? null : null) === tag.id).reduce((s, l) => s + l.seconds, 0) / 60;
      const planned = weekTasks.filter((t) => t.tagId === tag.id).reduce((s, t) => s + plannedMin(t), 0);
      return { ...tag, tracked, planned };
    })
    .filter((r) => r.tracked >= 1 || r.planned > 0)
    .sort((a, b) => b.planned - a.planned);
  const maxTag = Math.max(1, ...tagRows.map((r) => Math.max(r.tracked, r.planned)));

  const streak = dayStreak(tasks);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <T v="label" tone="marker">{`This week · ${monday.format('D MMM')} – ${monday.add(6, 'day').format('D MMM')}`}</T>
        <View style={{ alignSelf: 'flex-start' }}>
          <T v="display" accessibilityRole="header">
            Stats
          </T>
          <Squiggle color={c.marker} width={96} />
        </View>

        <View style={styles.tiles}>
          <Card style={styles.tile} tilt={-0.8}>
            <View style={styles.tileTop}>
              <Doodle name="flame" color={c.markerText} size={22} />
              <Text style={[TYPE.display, { color: c.ink }]}>{streak}</Text>
            </View>
            <T v="small" tone="faded">{streak === 1 ? 'day with everything done' : 'days in a row with everything done'}</T>
          </Card>
          <Card style={styles.tile} tilt={0.8}>
            <Text style={[TYPE.display, { color: c.ink }]}>{weekTasks.length ? `${Math.round((done / weekTasks.length) * 100)}%` : '–'}</Text>
            <T v="small" tone="faded">{`${done} of ${weekTasks.length} tasks done`}</T>
          </Card>
        </View>

        <SectionLabel>Focus time per day</SectionLabel>
        <Card raised={false} style={{ paddingVertical: 14 }}>
          <View style={styles.chart} accessible accessibilityLabel={`Focus time this week: ${week.map((d, i) => `${d.format('dddd')} ${formatDuration(perDay[i])}`).join(', ')}`}>
            {week.map((d, i) => {
              const isToday = d.isSame(now, 'day');
              const h = (perDay[i] / maxDay) * 120;
              return (
                <View key={d.format('d')} style={styles.barCol}>
                  <Text style={[TYPE.small, { color: c.inkFaded, fontSize: 12 }]} numberOfLines={1}>
                    {perDay[i] >= 1 ? formatDuration(perDay[i]).replace(' min', 'm') : ''}
                  </Text>
                  <View style={[styles.barTrack, { borderBottomColor: c.ink }]}>
                    <View style={[styles.bar, { height: Math.max(perDay[i] >= 1 ? 4 : 0, h), backgroundColor: c.ballpoint, borderColor: c.ink }]} />
                  </View>
                  <Text style={{ fontFamily: isToday ? FONT.head : FONT.label, fontSize: 13, color: isToday ? c.markerText : c.ink }}>{d.format('dd')}</Text>
                </View>
              );
            })}
          </View>
        </Card>

        <SectionLabel>Planned and tracked</SectionLabel>
        <Card raised={false}>
          <View style={styles.compareRow}>
            <View style={{ flex: 1 }}>
              <T v="small" tone="faded">
                Planned
              </T>
              <T v="title">{formatDuration(plannedTotal)}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T v="small" tone="faded">
                Tracked with the timer
              </T>
              <T v="title">{formatDuration(trackedTotal)}</T>
            </View>
          </View>
          {!weekLogs.length ? (
            <T v="small" tone="faded" style={{ marginTop: 6 }}>
              Start a block on the Focus tab to track real time.
            </T>
          ) : null}
        </Card>

        {tagRows.length ? (
          <>
            <SectionLabel>By tag</SectionLabel>
            <View style={{ gap: 12 }}>
              {tagRows.map((r) => (
                <View key={r.name} accessible accessibilityLabel={`${r.name}: planned ${formatDuration(r.planned)}, tracked ${formatDuration(r.tracked)}`}>
                  <View style={styles.tagHead}>
                    <View style={[styles.tagDot, { backgroundColor: r.color }]} />
                    <T style={{ flex: 1 }}>{r.name}</T>
                    <T v="small" tone="faded">{`${formatDuration(r.tracked)} of ${formatDuration(r.planned)}`}</T>
                  </View>
                  <View style={[styles.tagTrack, SHAPE.small, { borderColor: c.ink, backgroundColor: c.card }]}>
                    <View style={[styles.tagPlanned, { width: `${(r.planned / maxTag) * 100}%`, borderColor: r.color }]} />
                    <View style={[styles.tagTracked, { width: `${(r.tracked / maxTag) * 100}%`, backgroundColor: r.color }]} />
                  </View>
                </View>
              ))}
              <T v="small" tone="faded">
                Filled part is tracked time. The outline is what was planned.
              </T>
            </View>
          </>
        ) : null}

        {habits.length ? (
          <>
            <SectionLabel>Habits · last 7 days</SectionLabel>
            <View style={{ gap: 10 }}>
              {habits.map((h) => {
                const days = habitDays[h.id] ?? [];
                const last7 = Array.from({ length: 7 }, (_, i) => now.subtract(6 - i, 'day'));
                return (
                  <View key={h.id} style={styles.habitRow} accessible accessibilityLabel={`${h.name}: ${habitStreak(days)} day streak`}>
                    <T style={{ flex: 1 }} numberOfLines={1}>
                      {h.name}
                    </T>
                    <View style={styles.habitDots}>
                      {last7.map((d) => {
                        const on = days.includes(d.format('YYYY-MM-DD'));
                        return <View key={d.format('D')} style={[styles.habitDot, { borderColor: c.ink, backgroundColor: on ? c.ballpoint : 'transparent' }]} />;
                      })}
                    </View>
                    <View style={styles.streak}>
                      <Doodle name="flame" color={c.markerText} size={16} />
                      <T v="label">{String(habitStreak(days))}</T>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  tiles: { flexDirection: 'row', gap: 12, marginTop: 18 },
  tile: { flex: 1, gap: 2 },
  tileTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 160 },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { height: 120, justifyContent: 'flex-end', width: '100%', alignItems: 'center', borderBottomWidth: 2 },
  bar: { width: '58%', borderWidth: 2, borderTopLeftRadius: 4, borderTopRightRadius: 7 },
  compareRow: { flexDirection: 'row', gap: 12 },
  tagHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  tagDot: { width: 12, height: 12, borderRadius: 6 },
  tagTrack: { height: 16, borderWidth: 2, overflow: 'hidden', justifyContent: 'center' },
  tagPlanned: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRightWidth: 2, borderStyle: 'dashed' },
  tagTracked: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  habitRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  habitDots: { flexDirection: 'row', gap: 5 },
  habitDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 2, minWidth: 34 },
});
