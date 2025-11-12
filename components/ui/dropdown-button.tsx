import React, { useState } from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

type Props = {
  title?: string;
  options: string[];
  onSelect?: (opt: string) => void;
  disabled?: boolean;
};

export default function DropdownButton({ title = 'Options', options, onSelect, disabled }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <View className="relative w-full">
      <TouchableOpacity
        className={`w-full px-3 py-2 border border-slate-300 rounded items-center justify-center ${disabled ? 'opacity-60 bg-slate-200' : 'bg-white'}`}
        onPress={() => {
          if (disabled) return;
          setOpen((v) => !v);
        }}
        accessibilityLabel="open-dropdown"
        accessibilityState={{ disabled: !!disabled }}>
        <Text className="text-slate-900 text-sm font-semibold text-center">{title} ▾</Text>
      </TouchableOpacity>

      {open && (
        <View className="absolute top-full left-0 bg-white rounded-md py-1 mt-2 w-full shadow-lg z-10 border border-slate-300">
          <ScrollView className="max-h-48" nestedScrollEnabled>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                className="py-2 px-3 w-full"
                onPress={() => {
                  setOpen(false);
                  onSelect?.(opt);
                }}>
                <Text className="text-slate-900 text-sm">{opt}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
