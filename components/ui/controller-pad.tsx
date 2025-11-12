import React from 'react';
import { Pressable, Text, View } from 'react-native';

type Props = {
  disabled?: boolean;
  onForwardIn?: () => void;
  onForwardOut?: () => void;
  onLeftIn?: () => void;
  onLeftOut?: () => void;
  onRightIn?: () => void;
  onRightOut?: () => void;
  onBackIn?: () => void;
  onBackOut?: () => void;
};

export function ControllerPad({
  disabled = false,
  onForwardIn,
  onForwardOut,
  onLeftIn,
  onLeftOut,
  onRightIn,
  onRightOut,
  onBackIn,
  onBackOut,
}: Props) {
  const btnBase = `w-16 h-16 rounded-lg items-center justify-center border border-slate-300 ${disabled ? 'bg-slate-200' : 'bg-white'}`;

  return (
    <View className="items-center justify-center gap-3 py-3">
      <Pressable
        accessibilityLabel="forward"
        disabled={disabled}
        onPressIn={onForwardIn}
        onPressOut={onForwardOut}
        className={btnBase}
      >
  <Text className="text-slate-900 text-2xl font-semibold">▲</Text>
      </Pressable>

      <View className="flex-row gap-3">
        <Pressable
          accessibilityLabel="left"
          disabled={disabled}
          onPressIn={onLeftIn}
          onPressOut={onLeftOut}
          className={btnBase}
        >
          <Text className="text-slate-900 text-2xl font-semibold">◀</Text>
        </Pressable>

        <Pressable
          accessibilityLabel="right"
          disabled={disabled}
          onPressIn={onRightIn}
          onPressOut={onRightOut}
          className={btnBase}
        >
          <Text className="text-slate-900 text-2xl font-semibold">▶</Text>
        </Pressable>
      </View>

      <Pressable
        accessibilityLabel="back"
        disabled={disabled}
        onPressIn={onBackIn}
        onPressOut={onBackOut}
        className={btnBase}
      >
  <Text className="text-slate-900 text-2xl font-semibold">▼</Text>
      </Pressable>
    </View>
  );
}

export default ControllerPad;
