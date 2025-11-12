import { View, Text, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

export default function WifiPlaceholder() {
  const router = useRouter();
  return (
    <View className="flex-1 bg-[#f2f2f7] justify-center items-center p-5">
      <Text className="text-[18px] font-semibold mb-3">WiFi</Text>
      <Text className="text-[#444444] text-center mb-5">Pantalla de WiFi (implementación pendiente).</Text>
      <TouchableOpacity onPress={() => router.back()} className="bg-[#34C759] py-3 px-5 rounded-md">
        <Text className="text-white font-semibold">Volver</Text>
      </TouchableOpacity>
    </View>
  );
}
