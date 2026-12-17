import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { hardShadow, useSketchTheme } from '@/constants/theme';
import { useTaskStore } from '@/store/tasksStore';
import { Doodle } from './sketch';

/** Ballpoint-blue add button. Opens a new task, preset to `day` when given (Plan tab). */
const FloatingAddButton = ({ day }: { day?: string }) => {
  const { c } = useSketchTheme();
  const openAddTask = useTaskStore((s) => s.openAddTask);
  return (
    <Pressable
      onPress={() => openAddTask(day)}
      accessibilityRole="button"
      accessibilityLabel="Add a task"
      style={({ pressed }) => [
        styles.fab,
        { backgroundColor: c.ballpoint, borderColor: c.ink },
        pressed ? { transform: [{ translateX: 3 }, { translateY: 3 }] } : hardShadow(c.shadow, 3),
      ]}
    >
      <Doodle name="plus" color={c.onBallpoint} size={30} strokeWidth={2.8} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 60,
    height: 60,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 26,
    borderBottomRightRadius: 34,
    borderBottomLeftRadius: 24,
  },
});

export default FloatingAddButton;
