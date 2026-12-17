import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';

export type NextUpProps = {
  label: string;
  title: string;
  time: string;
  doneText: string;
  dark?: boolean;
};

export function NextUpWidget({ label, title, time, doneText, dark = false }: NextUpProps) {
  const paper = dark ? '#1C1F2A' : '#FDFBF7';
  const ink = dark ? '#ECE7DC' : '#2B2B2B';
  const faded = dark ? '#ABA79C' : '#5C5A55';
  const blue = dark ? '#8FB4FF' : '#2D5DA1';
  const onBlue = dark ? '#141722' : '#FFFFFF';

  return (
    <FlexWidget
      clickAction="OPEN_APP"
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
        <TextWidget text={doneText} style={{ fontSize: 13, color: faded }} />
        <FlexWidget
          clickAction="OPEN_URI"
          clickActionData={{ uri: 'izzattime://focus' }}
          style={{ backgroundColor: blue, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <TextWidget text="Focus" style={{ fontSize: 14, fontWeight: 'bold', color: onBlue }} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
