import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import dayjs from 'dayjs';
import { Palette, SHAPE, TYPE, hardShadow, tagColor, useSketchTheme, useThemedStyles } from '@/constants/theme';
import { EditScope, RepeatKind, Task, TaskDraft, useTaskStore } from '@/store/tasksStore';
import { useUiStore } from '@/store/uiStore';
import { parseQuickAdd } from '@/services/quickAdd';
import { Sheet } from './sketch/Sheet';
import { SketchInput } from './sketch/SketchInput';
import { Checkbox, Chip, Doodle, IconButton, SketchButton, T } from './sketch';
import { DatePanel, TimePanel } from './sketch/Pickers';

const DURATIONS = [15, 30, 60, 120];
const REMINDERS: { value: number; label: string }[] = [
  { value: 0, label: 'At start' },
  { value: 5, label: '5 min before' },
  { value: 10, label: '10 min before' },
  { value: 30, label: '30 min before' },
  { value: 60, label: '1 h before' },
];
const REPEATS: { value: RepeatKind; label: string }[] = [
  { value: 'none', label: 'Does not repeat' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

type SubItem = { key: string; title: string; done: boolean };

type Form = {
  title: string;
  description: string;
  location: string;
  isInbox: boolean;
  day: string; // YYYY-MM-DD
  hour: number;
  minute: number;
  durationMin: number;
  /** Set when the end was picked by hand instead of from a duration chip. */
  customEnd: string | null;
  tagId: number | null;
  reminders: number[];
  repeat: RepeatKind;
  repeatCount: number;
  subtasks: SubItem[];
};

type Confirm = null | 'discard' | 'delete' | { scopeFor: 'save' | 'delete' };

let subKey = 0;
const nextKey = () => `s${(subKey += 1)}`;

const nextHalfHour = () => {
  const now = dayjs();
  const add = now.minute() < 30 ? 30 - now.minute() : 60 - now.minute();
  return now.add(add, 'minute').second(0);
};

const blankForm = (presetDay?: string): Form => {
  const isFutureDay = presetDay && dayjs(presetDay).isAfter(dayjs(), 'day');
  const start = isFutureDay ? dayjs(presetDay).hour(9).minute(0) : nextHalfHour();
  return {
    title: '',
    description: '',
    location: '',
    isInbox: false,
    day: start.format('YYYY-MM-DD'),
    hour: start.hour(),
    minute: start.minute(),
    durationMin: 30,
    customEnd: null,
    tagId: null,
    reminders: [30, 0],
    repeat: 'none',
    repeatCount: 5,
    subtasks: [],
  };
};

const formFromTask = (t: Task): Form => {
  const s = dayjs(t.start);
  const durationMin = Math.max(5, dayjs(t.end).diff(s, 'minute'));
  return {
    title: t.title,
    description: t.description,
    location: t.location,
    isInbox: t.isInbox,
    day: s.format('YYYY-MM-DD'),
    hour: s.hour(),
    minute: s.minute(),
    durationMin,
    customEnd: DURATIONS.includes(durationMin) ? null : t.end,
    tagId: t.tagId,
    reminders: t.reminders,
    repeat: 'none',
    repeatCount: 5,
    subtasks: t.subtasks.map((st) => ({ key: nextKey(), title: st.title, done: st.done })),
  };
};

const startOf = (f: Form) => dayjs(f.day).hour(f.hour).minute(f.minute).second(0).millisecond(0);
const endOf = (f: Form) => (f.customEnd ? dayjs(f.customEnd) : startOf(f).add(f.durationMin, 'minute'));

const dayLabel = (day: string) => {
  const d = dayjs(day);
  if (d.isSame(dayjs(), 'day')) return 'Today';
  if (d.isSame(dayjs().add(1, 'day'), 'day')) return 'Tomorrow';
  return d.format('ddd D MMM');
};

export default function TaskSheet() {
  const sheet = useTaskStore((s) => s.sheet);
  const tasks = useTaskStore((s) => s.tasks);
  const tags = useTaskStore((s) => s.tags);
  const { closeSheet, addTask, updateTask, deleteTask, restoreTasks, removeAddedTasks, setCompleted } = useTaskStore.getState();
  const showToast = useUiStore((s) => s.showToast);
  const { c, dark } = useSketchTheme();
  const styles = useThemedStyles(makeStyles);

  const editing = sheet.open && sheet.mode === 'edit' ? tasks.find((t) => t.id === sheet.taskId) ?? null : null;
  const [form, setForm] = useState<Form>(blankForm());
  const [initial, setInitial] = useState('');
  const [errors, setErrors] = useState<{ name?: string; time?: string }>({});
  const [shake, setShake] = useState(0);
  const [showMore, setShowMore] = useState(false);
  const [picker, setPicker] = useState<null | 'date' | 'start' | 'end'>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [saving, setSaving] = useState(false);
  const [newStep, setNewStep] = useState('');
  const nameRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Reset the form each time the sheet opens (adjusting state during render, not in an effect).
  const openKey = sheet.open ? (sheet.mode === 'edit' ? `e${sheet.taskId}` : `a${sheet.presetDay ?? ''}${sheet.presetTitle ?? ''}`) : '';
  const [lastKey, setLastKey] = useState('');
  if (openKey !== lastKey) {
    setLastKey(openKey);
    if (openKey) {
      const f = editing ? formFromTask(editing) : { ...blankForm(sheet.open && sheet.mode === 'add' ? sheet.presetDay : undefined), title: sheet.open && sheet.mode === 'add' ? sheet.presetTitle ?? '' : '' };
      setForm(f);
      setInitial(JSON.stringify(f));
      setErrors({});
      setConfirm(null);
      setSaving(false);
      setNewStep('');
      setShowMore(!!(f.description || f.location || f.subtasks.length));
    }
  }

  // A new task opens with the keyboard up on the name field.
  const isAdd = sheet.open && sheet.mode === 'add';
  useEffect(() => {
    if (!openKey || !isAdd) return;
    const id = setTimeout(() => nameRef.current?.focus(), 350);
    return () => clearTimeout(id);
  }, [openKey, isAdd]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));
  const dirty = JSON.stringify(form) !== initial;
  const parsed = useMemo(() => parseQuickAdd(form.title), [form.title]);
  const start = startOf(form);
  const end = endOf(form);
  const inSeries = !!editing?.seriesId;

  const requestClose = () => {
    Keyboard.dismiss();
    if (dirty) setConfirm('discard');
    else closeSheet();
  };

  const applyParsed = () => {
    setForm((f) => {
      const next = { ...f, title: parsed.title, isInbox: parsed.day || parsed.time ? false : f.isInbox };
      if (parsed.day) next.day = parsed.day.format('YYYY-MM-DD');
      if (parsed.time) {
        next.hour = parsed.time.hour;
        next.minute = parsed.time.minute;
      }
      if (parsed.durationMin) {
        next.durationMin = parsed.durationMin;
        next.customEnd = null;
      }
      if (parsed.tagName) {
        const tag = tags.find((t) => t.name.toLowerCase() === parsed.tagName!.toLowerCase());
        if (tag) next.tagId = tag.id;
      }
      return next;
    });
  };

  const toDraft = (): TaskDraft => {
    const s = form.isInbox ? dayjs().second(0) : start;
    const e = form.isInbox ? s.add(form.durationMin, 'minute') : end;
    return {
      title: form.title,
      description: form.description,
      location: form.location,
      start: s.toDate(),
      end: e.toDate(),
      isInbox: form.isInbox,
      tagId: form.tagId,
      reminders: form.reminders,
      repeat: form.repeat,
      repeatCount: form.repeatCount,
      subtasks: form.subtasks.filter((st) => st.title.trim()).map((st) => ({ title: st.title.trim(), done: st.done })),
    };
  };

  const validate = () => {
    const next: typeof errors = {};
    if (!form.title.trim()) next.name = 'Give the task a name';
    if (!form.isInbox && !end.isAfter(start)) next.time = 'End is before start. Pick a later end time.';
    setErrors(next);
    if (next.name || next.time) {
      setShake((n) => n + 1);
      return false;
    }
    return true;
  };

  const whenText = (draft: TaskDraft) =>
    draft.isInbox ? 'to the inbox' : `· ${dayjs(draft.start).isSame(dayjs(), 'day') ? '' : `${dayjs(draft.start).format('ddd')} `}${dayjs(draft.start).format('h:mm A')}`;

  const save = async (scope?: EditScope) => {
    if (saving || !validate()) return;
    if (editing && inSeries && !scope) {
      setConfirm({ scopeFor: 'save' });
      return;
    }
    setSaving(true);
    const draft = toDraft();
    try {
      if (editing) {
        await updateTask(editing.id, draft, scope ?? 'one');
        closeSheet();
        showToast(scope === 'following' ? 'Saved changes to this and later tasks' : 'Saved changes');
      } else {
        const ids = await addTask(draft);
        closeSheet();
        const extra = ids.length > 1 ? ` and ${ids.length - 1} repeats` : '';
        showToast(`Added ${draft.title.trim()} ${whenText(draft)}${extra}`, 'Undo', () => removeAddedTasks(ids));
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async (scope: EditScope) => {
    if (!editing) return;
    setSaving(true);
    const title = editing.title;
    const ids = await deleteTask(editing.id, scope);
    setSaving(false);
    closeSheet();
    showToast(ids.length > 1 ? `Deleted ${title} and ${ids.length - 1} later tasks` : `Deleted ${title}`, 'Undo', () => restoreTasks(ids));
  };

  const toggleDone = async () => {
    if (!editing) return;
    const done = !editing.completed;
    await setCompleted(editing.id, done);
    closeSheet();
    showToast(done ? `Marked ${editing.title} as done` : `Marked ${editing.title} as not done`, 'Undo', () => setCompleted(editing.id, !done));
  };

  const pickDuration = (min: number) => setForm((f) => ({ ...f, durationMin: min, customEnd: null }));

  const addStep = () => {
    if (!newStep.trim()) return;
    set('subtasks', [...form.subtasks, { key: nextKey(), title: newStep.trim(), done: false }]);
    setNewStep('');
  };

  const isOtherDay = !form.isInbox && dayLabel(form.day) !== 'Today' && dayLabel(form.day) !== 'Tomorrow';
  const endLabel = `Ends ${end.format('h:mm A')}${end.isSame(start, 'day') ? '' : ` ${end.format('ddd D MMM')}`}`;
  const canRepeat = !editing || !inSeries;

  const header = (
    <View style={styles.headerRow}>
      <T v="title" accessibilityRole="header">
        {editing ? 'Edit task' : 'New task'}
      </T>
      <IconButton icon="close" label="Close" onPress={requestClose} />
    </View>
  );

  const footer = editing ? (
    <View style={{ gap: 12 }}>
      <SketchButton label="Save changes" kind="primary" onPress={() => save()} disabled={saving} />
      <View style={styles.row}>
        <SketchButton label={editing.completed ? 'Mark as not done' : 'Mark as done'} onPress={toggleDone} compact style={{ flex: 1 }} />
        <SketchButton label="Delete" kind="danger" onPress={() => (inSeries ? setConfirm({ scopeFor: 'delete' }) : setConfirm('delete'))} compact style={{ flex: 1 }} />
      </View>
    </View>
  ) : (
    <SketchButton label="Save task" kind="primary" onPress={() => save()} disabled={saving} />
  );

  const overlay = confirm ? (
    <View style={styles.overlay}>
      <View style={[styles.confirmCard, SHAPE.card, hardShadow(c.shadow, 4)]}>
        {confirm === 'discard' && (
          <>
            <T v="heading">{editing ? 'Discard changes?' : 'Discard this task?'}</T>
            <View style={styles.row}>
              <SketchButton label="Keep editing" compact onPress={() => setConfirm(null)} style={{ flex: 1 }} />
              <SketchButton
                label="Discard"
                kind="danger"
                compact
                onPress={() => {
                  setConfirm(null);
                  closeSheet();
                }}
                style={{ flex: 1 }}
              />
            </View>
          </>
        )}
        {confirm === 'delete' && (
          <>
            <T v="heading">Delete this task?</T>
            <T tone="faded">You can undo this for a few seconds afterwards.</T>
            <View style={styles.row}>
              <SketchButton label="Cancel" compact onPress={() => setConfirm(null)} style={{ flex: 1 }} />
              <SketchButton label="Delete" kind="danger" compact onPress={() => remove('one')} style={{ flex: 1 }} />
            </View>
          </>
        )}
        {typeof confirm === 'object' && (
          <>
            <T v="heading">{confirm.scopeFor === 'save' ? 'Save changes to which tasks?' : 'Delete which tasks?'}</T>
            <T tone="faded">This task repeats. Earlier tasks in the series stay as they are.</T>
            <SketchButton
              label="This task only"
              compact
              kind={confirm.scopeFor === 'delete' ? 'danger' : 'plain'}
              onPress={() => {
                setConfirm(null);
                if (confirm.scopeFor === 'save') save('one');
                else remove('one');
              }}
            />
            <SketchButton
              label="This and later tasks"
              compact
              kind={confirm.scopeFor === 'delete' ? 'danger' : 'primary'}
              onPress={() => {
                setConfirm(null);
                if (confirm.scopeFor === 'save') save('following');
                else remove('following');
              }}
            />
            <SketchButton label="Cancel" compact onPress={() => setConfirm(null)} />
          </>
        )}
      </View>
    </View>
  ) : null;

  const fmtLen = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ''}`);
  const endValue = { hour: end.hour(), minute: end.minute(), dayOffset: end.isSame(start, 'day') ? 0 : 1 };
  const endFrom = (v: { hour: number; minute: number; dayOffset: number }) => start.startOf('day').add(v.dayOffset, 'day').hour(v.hour).minute(v.minute);

  const pickerPanel =
    picker === 'date' ? (
      <DatePanel
        value={form.day}
        onCancel={() => setPicker(null)}
        onDone={(day) => {
          setPicker(null);
          // Moving the day keeps the start time and length.
          setForm((f) => {
            const len = endOf(f).diff(startOf(f), 'minute');
            return { ...f, isInbox: false, day, durationMin: Math.max(5, len), customEnd: null };
          });
        }}
      />
    ) : picker === 'start' ? (
      <TimePanel
        title="Start time"
        value={{ hour: form.hour, minute: form.minute, dayOffset: 0 }}
        describe={(v) => `Ends ${dayjs(form.day).hour(v.hour).minute(v.minute).add(end.diff(start, 'minute'), 'minute').format('h:mm A')}, same length`}
        onCancel={() => setPicker(null)}
        onDone={(v) => {
          setPicker(null);
          // Moving the start keeps the length, so the end moves with it.
          setForm((f) => {
            const oldLen = endOf(f).diff(startOf(f), 'minute');
            return { ...f, hour: v.hour, minute: v.minute, durationMin: Math.max(5, oldLen), customEnd: null };
          });
          setErrors((e) => ({ ...e, time: undefined }));
        }}
      />
    ) : picker === 'end' ? (
      <TimePanel
        title="End time"
        value={endValue}
        allowNextDay
        describe={(v) => {
          const len = endFrom(v).diff(start, 'minute');
          return len > 0 ? `${fmtLen(len)} long` : '';
        }}
        validate={(v) => (endFrom(v).diff(start, 'minute') < 5 ? `Pick a time after ${start.format('h:mm A')}, or choose Next day.` : null)}
        onCancel={() => setPicker(null)}
        onDone={(v) => {
          setPicker(null);
          const e = endFrom(v);
          const len = e.diff(start, 'minute');
          setForm((f) => ({ ...f, durationMin: len, customEnd: DURATIONS.includes(len) ? null : e.toISOString() }));
          setErrors((er) => ({ ...er, time: undefined }));
        }}
      />
    ) : null;

  return (
    <Sheet visible={sheet.open} onRequestClose={picker ? () => setPicker(null) : requestClose} header={header} footer={footer} overlay={pickerPanel ?? overlay}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        {/* Name */}
        <SketchInput
          ref={nameRef}
          label="What are you doing?"
          placeholder="Gym tomorrow 6pm 1h"
          value={form.title}
          onChangeText={(text) => {
            set('title', text);
            if (errors.name) setErrors((e) => ({ ...e, name: undefined }));
          }}
          returnKeyType="done"
          onSubmitEditing={() => Keyboard.dismiss()}
          error={errors.name}
          shake={shake}
          big
          hint={
            parsed.found.length && parsed.title !== form.title.trim() ? (
              <Pressable onPress={applyParsed} accessibilityRole="button" style={styles.parseHint} hitSlop={6}>
                <Doodle name="bolt" color={c.markerText} size={16} />
                <Text style={[TYPE.small, { color: c.ink, flex: 1 }]}>{parsed.found.join(' · ')}</Text>
                <Text style={[TYPE.label, { color: c.ballpoint }]}>Use this</Text>
              </Pressable>
            ) : null
          }
        />

        {/* When */}
        <View style={styles.group}>
          <T v="label" tone="faded">
            When
          </T>
          <View style={styles.wrap}>
            <Chip label="Today" selected={!form.isInbox && dayLabel(form.day) === 'Today'} onPress={() => setForm((f) => ({ ...f, isInbox: false, day: dayjs().format('YYYY-MM-DD'), customEnd: null }))} />
            <Chip label="Tomorrow" selected={!form.isInbox && dayLabel(form.day) === 'Tomorrow'} onPress={() => setForm((f) => ({ ...f, isInbox: false, day: dayjs().add(1, 'day').format('YYYY-MM-DD'), customEnd: null }))} />
            <Chip label={isOtherDay ? dayLabel(form.day) : 'Pick a day'} icon="calendar" selected={isOtherDay} onPress={() => setPicker('date')} />
            <Chip label="No time yet" icon="inbox" selected={form.isInbox} onPress={() => set('isInbox', !form.isInbox)} />
          </View>
          {form.isInbox ? (
            <T v="small" tone="faded">
              It waits in the inbox on the Plan tab until you give it a time.
            </T>
          ) : (
            <>
              <View style={styles.wrap}>
                <Chip label={`Starts ${start.format('h:mm A')}`} icon="clock" selected onPress={() => setPicker('start')} />
              </View>
              <View style={styles.wrap}>
                {DURATIONS.map((m) => (
                  <Chip key={m} label={m < 60 ? `${m} min` : `${m / 60} h`} selected={!form.customEnd && form.durationMin === m} onPress={() => pickDuration(m)} />
                ))}
                <Chip label="Custom" selected={!!form.customEnd || !DURATIONS.includes(form.durationMin)} onPress={() => setPicker('end')} />
              </View>
              <Pressable onPress={() => setPicker('end')} accessibilityRole="button" accessibilityHint="Pick an exact end time" style={styles.endRow} hitSlop={6}>
                <Text style={[TYPE.heading, { color: c.ink }]}>{endLabel}</Text>
                <Doodle name="edit" color={c.inkFaded} size={18} />
              </Pressable>
              {errors.time ? <T v="small" tone="marker">{errors.time}</T> : null}
            </>
          )}
        </View>

        {/* Tag */}
        {tags.length ? (
          <View style={styles.group}>
            <T v="label" tone="faded">
              Tag
            </T>
            <View style={styles.wrap}>
              {tags.map((tag) => (
                <Chip key={tag.id} label={tag.name} color={tagColor(tag.color, dark)} selected={form.tagId === tag.id} onPress={() => set('tagId', form.tagId === tag.id ? null : tag.id)} />
              ))}
            </View>
          </View>
        ) : null}

        {/* Reminders */}
        {!form.isInbox && (
          <View style={styles.group}>
            <T v="label" tone="faded">
              Remind me
            </T>
            <View style={styles.wrap}>
              {REMINDERS.map((r) => {
                const on = form.reminders.includes(r.value);
                return (
                  <Chip
                    key={r.value}
                    label={r.label}
                    icon={on ? 'bell' : undefined}
                    selected={on}
                    onPress={() => set('reminders', on ? form.reminders.filter((x) => x !== r.value) : [...form.reminders, r.value].sort((a, b) => b - a))}
                  />
                );
              })}
            </View>
          </View>
        )}

        {/* Repeat */}
        {!form.isInbox && (
          <View style={styles.group}>
            <T v="label" tone="faded">
              Repeat
            </T>
            {canRepeat ? (
              <>
                <View style={styles.wrap}>
                  {REPEATS.map((r) => (
                    <Chip key={r.value} label={r.label} selected={form.repeat === r.value} onPress={() => set('repeat', r.value)} />
                  ))}
                </View>
                {form.repeat !== 'none' && (
                  <View style={styles.stepper}>
                    <IconButton icon="chevronLeft" label="Fewer times" onPress={() => set('repeatCount', Math.max(2, form.repeatCount - 1))} />
                    <T v="heading" accessibilityLiveRegion="polite">{`${form.repeatCount} times`}</T>
                    <IconButton icon="chevronRight" label="More times" onPress={() => set('repeatCount', Math.min(30, form.repeatCount + 1))} />
                  </View>
                )}
              </>
            ) : (
              <T tone="faded">This task is part of a repeating series. Saving asks whether to change later tasks too.</T>
            )}
          </View>
        )}

        {/* More details */}
        <Pressable onPress={() => setShowMore((v) => !v)} style={styles.moreRow} accessibilityRole="button" accessibilityState={{ expanded: showMore }}>
          <Doodle name={showMore ? 'chevronDown' : 'chevronRight'} color={c.ink} size={18} />
          <T v="heading">More details</T>
          {!showMore && (form.description || form.location || form.subtasks.length) ? <T v="small" tone="faded">filled in</T> : null}
        </Pressable>
        {showMore && (
          <View style={{ gap: 14 }}>
            <SketchInput label="Notes" placeholder="Anything to remember" value={form.description} onChangeText={(v) => set('description', v)} multiline />
            <SketchInput label="Location" placeholder="Where?" value={form.location} onChangeText={(v) => set('location', v)} returnKeyType="done" />
            <View style={{ gap: 4 }}>
              <T v="label" tone="faded">
                Steps
              </T>
              {form.subtasks.map((st, i) => (
                <View key={st.key} style={styles.stepRow}>
                  <Checkbox checked={st.done} label={st.title || `Step ${i + 1}`} size={22} onToggle={() => set('subtasks', form.subtasks.map((x) => (x.key === st.key ? { ...x, done: !x.done } : x)))} />
                  <TextInput
                    value={st.title}
                    onChangeText={(v) => set('subtasks', form.subtasks.map((x) => (x.key === st.key ? { ...x, title: v } : x)))}
                    style={[TYPE.body, styles.stepInput, { color: c.ink }]}
                    accessibilityLabel={`Step ${i + 1}`}
                  />
                  <IconButton icon="close" label={`Remove step ${st.title}`} size={18} onPress={() => set('subtasks', form.subtasks.filter((x) => x.key !== st.key))} />
                </View>
              ))}
              <View style={styles.stepRow}>
                <Doodle name="plus" color={c.inkFaded} size={20} />
                <TextInput
                  value={newStep}
                  onChangeText={setNewStep}
                  placeholder="Add a step"
                  placeholderTextColor={c.inkFaded}
                  onSubmitEditing={addStep}
                  submitBehavior="submit"
                  returnKeyType="done"
                  style={[TYPE.body, styles.stepInput, { color: c.ink }]}
                  accessibilityLabel="Add a step"
                />
                {newStep.trim() ? <SketchButton label="Add" compact onPress={addStep} /> : null}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

    </Sheet>
  );
}

const makeStyles = (c: Palette) => ({
  headerRow: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, paddingBottom: 4 },
  body: { paddingHorizontal: 20, paddingBottom: 16, gap: 18 },
  group: { gap: 8 },
  wrap: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 },
  row: { flexDirection: 'row' as const, gap: 10 },
  endRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 44, alignSelf: 'flex-start' as const },
  parseHint: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 40, marginTop: 4 },
  stepper: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8 },
  moreRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 8, minHeight: 48 },
  stepRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 6, minHeight: 48 },
  stepInput: { flex: 1, borderBottomWidth: 1.5, borderBottomColor: c.inkFaded, paddingVertical: 6 },
  overlay: { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0, backgroundColor: c.dim, justifyContent: 'flex-end' as const, padding: 16 },
  confirmCard: { backgroundColor: c.card, borderWidth: 2, borderColor: c.ink, padding: 18, gap: 12 },
});
