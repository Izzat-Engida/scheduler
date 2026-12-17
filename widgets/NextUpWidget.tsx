import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export type WidgetButton = { label: string; action: string; data?: Record<string, unknown>; primary?: boolean };

export type NextUpProps = {
  label: string;
  title: string;
  time: string;
  footer: string;
  buttons: WidgetButton[];
  /** Marks the running state so the card turns sticky-note yellow. */
  running?: boolean;
  dark?: boolean;
};

export function NextUpWidget({ label, title, time, footer, buttons, running = false, dark = false }: NextUpProps) {
  const paper = running ? (dark ? '#4D4626' : '#FFF4A8') : dark ? '#1C1F2A' : '#FDFBF7';
  const ink = dark ? '#ECE7DC' : '#2B2B2B';
  const faded = dark ? '#ABA79C' : '#5C5A55';
  const blue = dark ? '#8FB4FF' : '#2D5DA1';
  const onBlue = dark ? '#141722' : '#FFFFFF';
  const card = dark ? '#252A38' : '#FFFFFF';

  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'izzattime://focus' }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: paper,
        borderWidth: 2,
        borderColor: ink,
        borderRadius: 20,
        padding: 14,
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget text={label} style={{ fontSize: 13, color: dark ? '#FF9285' : '#B8342A' }} />
        <TextWidget text={title} maxLines={2} truncate="END" style={{ fontSize: 19, fontWeight: 'bold', color: ink, marginTop: 4 }} />
        <TextWidget text={time} style={{ fontSize: 13, color: faded, marginTop: 2 }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent' }}>
        <TextWidget text={footer} maxLines={1} truncate="END" style={{ fontSize: 12, color: faded }} />
        <FlexWidget style={{ flexDirection: 'row' }}>
          {buttons.map((b) => (
            <FlexWidget
              key={b.action + b.label}
              clickAction={b.action}
              clickActionData={b.data}
              style={{
                backgroundColor: b.primary ? blue : card,
                borderWidth: 2,
                borderColor: ink,
                borderRadius: 14,
                paddingHorizontal: 12,
                paddingVertical: 7,
                marginLeft: 6,
              }}
            >
              <TextWidget text={b.label} style={{ fontSize: 14, fontWeight: 'bold', color: b.primary ? onBlue : ink }} />
            </FlexWidget>
          ))}
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
