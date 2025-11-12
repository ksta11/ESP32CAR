import { View, TouchableOpacity, Text } from 'react-native';
import { useRouter } from 'expo-router';

export default function HomeScreen() {

  const router = useRouter();

  return (
    <View className="flex-1 flex-row bg-[#f2f2f7]">
      <View className="flex-1 justify-center items-center p-5">
        <View className="flex-row">
          <TouchableOpacity
            onPress={() => router.push('/bluetooth' as any)}
            className="bg-[#0A84FF] py-3 px-5 rounded-md mr-3"
            accessibilityLabel="Usar Bluetooth"
          >
            <Text className="text-white font-semibold">Usar Bluetooth</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push('/wifi' as any)}
            className="bg-[#34C759] py-3 px-5 rounded-md"
            accessibilityLabel="Usar WiFi"
          >
            <Text className="text-white font-semibold">Usar WiFi</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
