import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { TAG_COLORS, TYPE, tagColor, useSketchTheme } from '@/constants/theme';
import { useTaskStore } from '@/store/tasksStore';
import { useCalendarStore } from '@/store/calendarStore';
import { Card, Checkbox, Chip, IconButton, Screen, SectionLabel, SketchButton, T } from '@/components/sketch';

function CalendarSection() {
  const { c } = useSketchTheme();
  const { enabled, permission, calendars, calendarIds, setEnabled, toggleCalendar } = useCalendarStore();
  return (
    <View>
      <SectionLabel>Calendar</SectionLabel>
      <Card raised={false} style={{ gap: 10 }}>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <T v="heading">Show calendar events</T>
            <T v="small" tone="faded">
              Events from the calendars on this phone, including Google Calendar, appear next to your tasks. They are read-only.
            </T>
          </View>
          <Switch
            value={enabled}
            onValueChange={setEnabled}
            trackColor={{ true: c.ballpoint, false: c.dots }}
            thumbColor={c.card}
            accessibilityLabel="Show calendar events"
          />
        </View>
        {permission === 'denied' && !enabled ? (
          <View style={{ gap: 8 }}>
            <T v="small" tone="marker">
              Calendar access is off for Izorium Time. Turn it on in the phone&apos;s settings, then try again.
            </T>
            <SketchButton label="Open phone settings" compact onPress={() => Linking.openSettings()} />
          </View>
        ) : null}
        {enabled &&
          calendars.map((cal) => (
            <View key={cal.id} style={styles.calRow}>
              <Checkbox checked={calendarIds.includes(cal.id)} label={cal.title} onToggle={() => toggleCalendar(cal.id)} size={22} />
              <View style={[styles.dot, { backgroundColor: cal.color }]} />
              <View style={{ flex: 1 }}>
                <T numberOfLines={1}>{cal.title}</T>
                {cal.source ? (
                  <T v="small" tone="faded" numberOfLines={1}>
                    {cal.source}
                  </T>
                ) : null}
              </View>
            </View>
          ))}
      </Card>
    </View>
  );
}

function TagSection() {
  const { c, dark } = useSketchTheme();
  const tags = useTaskStore((s) => s.tags);
  const { addTag, removeTag } = useTaskStore.getState();
  const [name, setName] = useState('');
  const [color, setColor] = useState('teal');
  const add = async () => {
    if (!name.trim()) return;
    await addTag(name, color);
    setName('');
  };
  return (
    <View>
      <SectionLabel>Tags</SectionLabel>
      <Card raised={false} style={{ gap: 4 }}>
        {tags.map((tag) => (
          <View key={tag.id} style={styles.listRow}>
            <View style={[styles.dot, { backgroundColor: tagColor(tag.color, dark) }]} />
            <T style={{ flex: 1 }}>{tag.name}</T>
            <IconButton icon="trash" label={`Delete tag ${tag.name}`} size={20} onPress={() => removeTag(tag.id)} />
          </View>
        ))}
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="New tag, like Reading"
          placeholderTextColor={c.inkFaded}
          onSubmitEditing={add}
          returnKeyType="done"
          accessibilityLabel="New tag name"
          style={[TYPE.body, styles.input, { color: c.ink, borderBottomColor: c.ink }]}
        />
        <View style={styles.wrap}>
          {Object.keys(TAG_COLORS).map((key) => (
            <Chip key={key} label={key[0].toUpperCase() + key.slice(1)} color={tagColor(key, dark)} selected={color === key} onPress={() => setColor(key)} />
          ))}
        </View>
        <SketchButton label="Add tag" compact disabled={!name.trim()} onPress={add} style={{ marginTop: 8 }} />
      </Card>
    </View>
  );
}

function HabitSection() {
  const habits = useTaskStore((s) => s.habits);
  const { removeHabit } = useTaskStore.getState();
  return (
    <View>
      <SectionLabel>Habits</SectionLabel>
      <Card raised={false}>
        {habits.length ? (
          habits.map((h) => (
            <View key={h.id} style={styles.listRow}>
              <T style={{ flex: 1 }}>{h.name}</T>
              <IconButton icon="trash" label={`Delete habit ${h.name}`} size={20} onPress={() => removeHabit(h.id)} />
            </View>
          ))
        ) : (
          <T tone="faded">No habits yet. Add them with + on the Today tab.</T>
        )}
      </Card>
    </View>
  );
}

export default function Settings() {
  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <IconButton icon="chevronLeft" label="Back" onPress={() => router.back()} />
          <T v="title" accessibilityRole="header">
            Settings
          </T>
        </View>
        <CalendarSection />
        <TagSection />
        <HabitSection />
        <T v="small" tone="faded" style={{ marginTop: 24 }}>
          Night notebook follows your phone&apos;s dark mode.
        </T>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 48 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -10 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  calRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  input: { borderBottomWidth: 2, minHeight: 48, marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
});
