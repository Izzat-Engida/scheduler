import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import dayjs from 'dayjs';
import { FONT, SHAPE, TYPE, useSketchTheme } from '@/constants/theme';
import { Task, formatDuration, useTaskStore } from '@/store/tasksStore';
import { elapsedMs, remainingMs, useFocusStore } from '@/store/focusStore';
import { Card, Checkbox, Chip, Doodle, Screen, SectionLabel, SketchButton, StickyNote, T } from '@/components/sketch';
import { MinutesStepper } from '@/components/sketch/Pickers';

const clock = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h ? String(m).padStart(2, '0') : String(m);
  return `${h ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
};

/** A drawn ring that empties as the block runs down. */
function Ring({ fraction, children }: { fraction: number; children: React.ReactNode }) {
  const { c } = useSketchTheme();
  const size = 240;
  const r = 104;
  const len = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.ink} strokeWidth={2} strokeDasharray="6 5" fill={c.card} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={c.ballpoint}
          strokeWidth={9}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${len} ${len}`}
          strokeDashoffset={len * (1 - fraction)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

function Steps({ task }: { task: Task }) {
  const { toggleSubtask } = useTaskStore.getState();
  if (!task.subtasks.length) return null;
  return (
    <View>
      <SectionLabel>Steps</SectionLabel>
      {task.subtasks.map((st) => (
        <View key={st.id} style={styles.step}>
          <Checkbox checked={st.done} label={st.title} onToggle={() => toggleSubtask(task.id, st.id)} size={22} />
          <T style={st.done ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined}>{st.title}</T>
        </View>
      ))}
    </View>
  );
}

function Running() {
  const { c } = useSketchTheme();
  const session = useFocusStore((s) => s.session)!;
  const { pause, resume, stop, start } = useFocusStore.getState();
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === session.taskId));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const left = remainingMs(session, now);
  const finished = left <= 0;
  const paused = !!session.pausedAt;

  if (finished) {
    return (
      <View style={{ gap: 14, marginTop: 20 }}>
        <StickyNote>
          <T v="title">{session.isBreak ? 'Break is over' : 'Block finished'}</T>
          <T tone="faded">{session.isBreak ? 'Ready for the next one?' : `${formatDuration(elapsedMs(session, now) / 60000)} on ${session.title}.`}</T>
        </StickyNote>
        {!session.isBreak && task && !task.completed ? <SketchButton label="Mark task as done" kind="primary" icon="tick" onPress={() => stop(true)} /> : null}
        {!session.isBreak ? (
          <SketchButton
            label="Take a 5-minute break"
            onPress={async () => {
              await stop(false);
              await start(null, 'Break', 5, true);
            }}
          />
        ) : null}
        <SketchButton label={session.isBreak ? 'Done' : 'Not now'} onPress={() => stop(false)} />
      </View>
    );
  }

  return (
    <View style={{ gap: 18, marginTop: 12 }}>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <T v="label" tone="marker">
          {session.isBreak ? 'On a break' : paused ? 'Paused' : 'Focusing on'}
        </T>
        <T v="title" style={{ textAlign: 'center' }} numberOfLines={2}>
          {session.title}
        </T>
      </View>
      <Ring fraction={left / session.durationMs}>
        <Text style={{ fontFamily: FONT.head, fontSize: 52, color: c.ink, fontVariant: ['tabular-nums'] }} accessibilityLabel={`${Math.ceil(left / 60000)} minutes left`}>
          {clock(left)}
        </Text>
        <T tone="faded">{`ends ${dayjs(now + left).format('h:mm A')}`}</T>
      </Ring>
      <View style={styles.row}>
        <SketchButton label={paused ? 'Resume' : 'Pause'} icon={paused ? 'play' : 'pause'} onPress={paused ? resume : pause} style={{ flex: 1 }} />
        <SketchButton label={session.isBreak ? 'End break' : 'Stop'} icon="stop" onPress={() => stop(false)} style={{ flex: 1 }} />
      </View>
      {!session.isBreak && task && !task.completed ? <SketchButton label="Done with this task" kind="primary" icon="tick" onPress={() => stop(true)} /> : null}
      {task ? <Steps task={task} /> : null}
    </View>
  );
}

function Idle() {
  const { c } = useSketchTheme();
  const params = useLocalSearchParams<{ taskId?: string }>();
  const tasks = useTaskStore((s) => s.tasks);
  const { start } = useFocusStore.getState();
  const now = dayjs();

  const fromParam = params.taskId ? tasks.find((t) => t.id === Number(params.taskId) && !t.completed) : undefined;
  const live = tasks.find((t) => !t.isInbox && !t.completed && dayjs(t.start).isBefore(now) && dayjs(t.end).isAfter(now));
  const next = tasks
    .filter((t) => !t.isInbox && !t.completed && dayjs(t.start).isAfter(now) && dayjs(t.start).isSame(now, 'day'))
    .sort((a, b) => dayjs(a.start).diff(dayjs(b.start)))[0];
  const task = fromParam ?? live ?? next;

  const untilEnd = task ? Math.max(5, dayjs(task.end).diff(now, 'minute')) : 0;
  const options = task && dayjs(task.start).isBefore(now) ? [untilEnd, 25, 50] : task ? [Math.max(5, dayjs(task.end).diff(dayjs(task.start), 'minute')), 25, 50] : [25, 50, 90];
  const unique = [...new Set(options)];
  const [minutes, setMinutes] = useState(unique[0]);
  const [custom, setCustom] = useState(false);
  const chosen = custom ? minutes : unique.includes(minutes) ? minutes : unique[0];

  return (
    <View>
      <T v="label" tone="marker">
        Focus mode
      </T>
      <Text style={[TYPE.display, { color: c.ink }]} accessibilityRole="header">
        One thing. <Text style={{ backgroundColor: c.highlight }}>Now.</Text>
      </Text>
      <T tone="faded" style={{ marginTop: 4 }}>
        Protect your attention and make the next block count.
      </T>

      <StickyNote style={{ marginTop: 26 }}>
        <View style={styles.noteTop}>
          <T v="label">{task ? (task === live ? 'Live now' : 'Next up') : 'Quick focus'}</T>
          <Doodle name="bolt" color={c.markerText} size={20} />
        </View>
        <T v="title" style={{ marginTop: 8 }} numberOfLines={2}>
          {task ? task.title : 'Focus without a task'}
        </T>
        {task ? <T tone="faded">{`${dayjs(task.start).format('dddd · h:mm')} – ${dayjs(task.end).format('h:mm A')}`}</T> : null}
        <View style={[styles.wrap, { marginTop: 12 }]}>
          {unique.map((m, i) => (
            <Chip
              key={m}
              label={i === 0 && task && task === live ? `${formatDuration(m)} (until it ends)` : formatDuration(m)}
              selected={!custom && chosen === m}
              onPress={() => {
                setCustom(false);
                setMinutes(m);
              }}
            />
          ))}
          <Chip label="Custom" icon="clock" selected={custom} onPress={() => setCustom(true)} />
        </View>
        {custom ? (
          <View style={{ marginTop: 12 }}>
            <MinutesStepper value={chosen} onChange={setMinutes} />
          </View>
        ) : null}
        <SketchButton label="Start block" icon="arrowRight" kind="primary" style={{ marginTop: 14 }} onPress={() => start(task?.id ?? null, task?.title ?? 'Quick focus', chosen)} />
      </StickyNote>
      {task ? <Steps task={task} /> : null}
    </View>
  );
}

export default function Focus() {
  const session = useFocusStore((s) => s.session);
  const tasks = useTaskStore((s) => s.tasks);
  const logs = useTaskStore((s) => s.timeLogs);
  const today = tasks.filter((t) => !t.isInbox && dayjs(t.start).isSame(dayjs(), 'day'));
  const done = today.filter((t) => t.completed).length;
  const focusMin = logs.filter((l) => dayjs(l.started_at).isSame(dayjs(), 'day')).reduce((sum, l) => sum + l.seconds, 0) / 60;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {session ? <Running /> : <Idle />}
        <View style={styles.stats}>
          {[
            { value: String(done), label: 'Done today' },
            { value: String(today.length), label: 'Planned' },
            { value: focusMin >= 1 ? formatDuration(focusMin) : '0 min', label: 'Focused' },
          ].map((s, i) => (
            <Card key={s.label} raised={false} tilt={i === 1 ? 1 : i === 2 ? -1 : 0} style={[styles.stat, SHAPE.small]}>
              <T v="title" style={{ textAlign: 'center' }}>
                {s.value}
              </T>
              <T v="small" tone="faded" style={{ textAlign: 'center' }}>
                {s.label}
              </T>
            </Card>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  row: { flexDirection: 'row', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  noteTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  step: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 28 },
  stat: { flex: 1, paddingHorizontal: 6 },
});
