import ControllerPad from '@/components/ui/controller-pad';
import DropdownButton from '@/components/ui/dropdown-button';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, PermissionsAndroid, Platform, Text, TouchableOpacity, View } from 'react-native';

export default function BluetoothScreen() {
  const handleAction = () => console.log('action');
  const [pairedDevices, setPairedDevices] = useState<any[]>([]);
  const [deviceNames, setDeviceNames] = useState<string[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [btError, setBtError] = useState<string | null>(null);
  const [selectedDeviceIndex, setSelectedDeviceIndex] = useState<number | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [hasPermissions, setHasPermissions] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'off' | 'on' | 'auto'>('off');

  // fetch paired devices (exposed so we can call refresh)
  async function fetchPaired() {
    setLoadingDevices(true);
    setBtError(null);
    try {
      // dynamic require so code doesn't crash on web or Expo Go without native module
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const BT = require('react-native-bluetooth-classic');
      if (!BT) {
        // native module not available (likely running in Expo Go)
        setBtError('Módulo nativo de Bluetooth no disponible. Ejecuta la app en un dev-client o build nativo para listar dispositivos enlazados.');
        setLoadingDevices(false);
        return;
      }

      // Log available methods for debugging
      const available: string[] = [];
      ['getBondedDevices','getPairedDevices','list','getDevices'].forEach((m) => { if (typeof (BT as any)[m] === 'function') available.push(m); });
      console.log('Bluetooth native module methods available:', available);

      const RNBC = (BT as any).default ?? BT;
      let list: any[] = [];
      let usedMethod = '';

      // prefer RNBluetoothClassic.list() when available (returns paired/bonded devices)
      if (typeof RNBC.list === 'function') {
        usedMethod = 'list';
        list = await RNBC.list();
      } else if (typeof RNBC.getBondedDevices === 'function') {
        usedMethod = 'getBondedDevices';
        list = await RNBC.getBondedDevices();
      } else if (typeof RNBC.getPairedDevices === 'function') {
        usedMethod = 'getPairedDevices';
        list = await RNBC.getPairedDevices();
      } else if (typeof RNBC.getDevices === 'function') {
        usedMethod = 'getDevices';
        list = await RNBC.getDevices();
      } else {
        setBtError('La librería nativa de Bluetooth no expone un método para listar dispositivos enlazados en este dispositivo/versión.');
        setLoadingDevices(false);
        return;
      }
      console.log('fetchPaired: used method=', usedMethod, 'returned count=', (list || []).length);

      const raw = list || [];

      // If we used `list`, assume the library already returns paired/bonded devices
      // and accept the list as-is (only deduplicate). For other methods, strictly
      // filter by bonded/paired flags.
      let finalList: any[] = [];
      if (usedMethod === 'list') {
        finalList = raw;
      } else {
        const bonded = raw.filter((d: any) => d && (d.bonded === true || d.isBonded === true || d.paired === true || d.isPaired === true));
        finalList = bonded;
      }

      // Deduplicate by address/id
      const seen = new Set<string>();
      finalList = finalList.filter((d: any) => {
        const key = String(d.address ?? d.id ?? d.name ?? JSON.stringify(d));
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      if (finalList.length === 0) {
        console.log('fetchPaired: finalList empty, raw=', raw);
        setPairedDevices([]);
        setDeviceNames([]);
        setBtError('No hay dispositivos enlazados. Por favor empareja el ESP32 desde Ajustes → Bluetooth.');
      } else {
        const names = finalList.map((d: any) => d.name ?? d.deviceName ?? d.address ?? d.id ?? JSON.stringify(d));
        setPairedDevices(finalList);
        setDeviceNames(names);
      }
      // reset selection if necessary
      if ((list || []).length === 0) setSelectedDeviceIndex(null);
    } catch (err: any) {
      setBtError(String(err?.message ?? err));
    } finally {
      setLoadingDevices(false);
    }
  }

  // Request runtime permissions on Android before fetching bonded devices
  async function requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      setHasPermissions(true);
      return true;
    }

    try {
      const P: any = PermissionsAndroid.PERMISSIONS as any;
      const perms: string[] = [];
      // Android 12+ has BLUETOOTH_SCAN / BLUETOOTH_CONNECT; older use location
      if (P?.BLUETOOTH_SCAN) perms.push(P.BLUETOOTH_SCAN);
      if (P?.BLUETOOTH_CONNECT) perms.push(P.BLUETOOTH_CONNECT);
      if (P?.ACCESS_FINE_LOCATION) perms.push(P.ACCESS_FINE_LOCATION);

      if (perms.length === 0) {
        // fallback: request fine location which older RN versions expose
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
        const ok = res === PermissionsAndroid.RESULTS.GRANTED;
        setHasPermissions(ok);
        if (!ok) setBtError('Permisos denegados. Habilita permisos Bluetooth en los ajustes.');
        return ok;
      }

  const result = await PermissionsAndroid.requestMultiple(perms as any);
      const allGranted = Object.values(result).every((v) => v === PermissionsAndroid.RESULTS.GRANTED);
      setHasPermissions(allGranted);
      if (!allGranted) setBtError('Permisos denegados. Habilita permisos Bluetooth en los ajustes.');
      return allGranted;
    } catch (e) {
      console.log('requestPermissions error', e);
      setHasPermissions(false);
      setBtError('Error solicitando permisos Bluetooth.');
      return false;
    }
  }

  useEffect(() => {
    (async () => {
      const ok = await requestPermissions();
      if (ok) {
        await fetchPaired();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // send a single-letter command to the connected device.
  // Assumption: 's' = stop (sent on release). Change if your firmware expects another code.
  const sendCommand = useCallback(async (letter: string) => {
    console.log('sendCommand', letter);
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const BT = require('react-native-bluetooth-classic');
      if (!BT) return;
      const RNBC = (BT as any).default ?? BT;

      // prefer RNBC.write
      if (typeof RNBC.write === 'function') {
        await RNBC.write(letter);
        return;
      }

      // fallback: writeToDevice if available
      if (typeof RNBC.writeToDevice === 'function' && selectedDeviceIndex !== null) {
        const device = pairedDevices[selectedDeviceIndex];
        await RNBC.writeToDevice(device?.address ?? device?.id ?? device, letter);
        return;
      }

      if (typeof RNBC.writeWithoutResponse === 'function') {
        await RNBC.writeWithoutResponse(letter);
        return;
      }

      console.log('no write method available on BT module');
    } catch (e) {
      console.log('sendCommand error', e);
    }
  }, [pairedDevices, selectedDeviceIndex]);
  
  const connectToSelected = useCallback(async () => {
    if (selectedDeviceIndex === null) return console.log('No device selected');
    const device = pairedDevices[selectedDeviceIndex];
    setConnecting(true);
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const BT = require('react-native-bluetooth-classic');
      if (!BT) throw new Error('native module not available');
      const RNBC = (BT as any).default ?? BT;

      // prefer RNBC.connect(device.id)
      if (typeof RNBC.connect === 'function') {
        const id = device?.id ?? device?.address ?? device;
        await RNBC.connect(id);
      } else if (typeof RNBC.connectToDevice === 'function') {
        const id = device?.id ?? device?.address ?? device;
        await RNBC.connectToDevice(id);
      }

      // verify connection
      if (typeof RNBC.isConnected === 'function') {
        const ok = await RNBC.isConnected();
        setIsConnected(!!ok);
      } else {
        setIsConnected(true);
      }
      console.log('connected to', device);

      // If the mode is 'off' by default, send 'J' automatically once connected
      if ((typeof RNBC.isConnected !== 'function' || (await RNBC.isConnected())) && mode === 'off') {
        try {
          await sendCommand('J');
          console.log('auto-sent J for off mode');
        } catch (e) {
          console.log('auto-send J failed', e);
        }
      }
    } catch (e) {
      console.log('connect error', e);
      setBtError(String((e as any)?.message ?? e));
      setIsConnected(false);
    } finally {
      setConnecting(false);
    }
  }, [pairedDevices, selectedDeviceIndex, mode, sendCommand]);

  const disconnectFromDevice = useCallback(async () => {
    try {
      // First: attempt to send the 'off' command (J) before closing the connection.
      try {
        await sendCommand('J');
        console.log('sent J before disconnect');
      } catch (e) {
        console.log('failed to send J before disconnect', e);
      }

      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const BT = require('react-native-bluetooth-classic');
      if (!BT) return;
      const RNBC = (BT as any).default ?? BT;
      if (typeof RNBC.disconnect === 'function') {
        await RNBC.disconnect();
      } else if (typeof RNBC.cancelConnection === 'function') {
        await RNBC.cancelConnection();
      } else if (typeof RNBC.disconnectDevice === 'function' && selectedDeviceIndex !== null) {
        const device = pairedDevices[selectedDeviceIndex];
        await RNBC.disconnectDevice(device?.id ?? device?.address ?? device);
      }
    } catch (e) {
      console.log('disconnect error', e);
    } finally {
      setMode('off');
      setIsConnected(false);
    }
  }, [pairedDevices, selectedDeviceIndex, sendCommand]);

  return (
    <View className="flex-1 flex-row bg-[#f2f2f7]">
      {/* Left: controller pad */}
  <View className="w-1/3 items-center justify-center p-4">
        <ControllerPad
          disabled={!isConnected}
          onForwardIn={() => sendCommand('F')}
          onForwardOut={() => sendCommand('S')}
          onLeftIn={() => sendCommand('L')}
          onLeftOut={() => sendCommand('S')}
          onRightIn={() => sendCommand('R')}
          onRightOut={() => sendCommand('S')}
          onBackIn={() => sendCommand('B')}
          onBackOut={() => sendCommand('S')}
        />
      </View>

      {/* Middle: connection and settings */}
      <View className="w-1/3 p-4 justify-center items-center">
        <View className="flex flex-col space-y-3 w-full items-center">
          {/* Dropdown moved to the middle column so selection is near the connect control */}
          {loadingDevices ? (
            <ActivityIndicator size="small" color="#000" />
          ) : hasPermissions === false ? (
            <View className="w-full items-center">
              <Text className="text-base font-semibold text-[#11181C]">Permisos Bluetooth denegados</Text>
              <Text className="text-base opacity-80 text-center text-[#11181C]">Habilita permisos Bluetooth en los ajustes para listar dispositivos enlazados.</Text>
              <View className="flex-row space-x-2 mt-2">
                <TouchableOpacity className="px-3 py-2 border border-slate-300 rounded mr-2" onPress={() => Linking.openSettings()}>
                  <Text className="text-base text-[#11181C]">Abrir ajustes</Text>
                </TouchableOpacity>
                <TouchableOpacity className="px-3 py-2 border border-slate-300 rounded" onPress={async () => {
                  const ok = await requestPermissions();
                  if (ok) await fetchPaired();
                }}>
                  <Text className="text-base text-[#11181C]">Reintentar</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : btError ? (
            <View className="w-full items-center">
              <Text className="text-base font-semibold text-[#11181C]">{btError}</Text>
              <TouchableOpacity className="px-3 py-2 border border-slate-300 rounded mt-2" onPress={async () => await fetchPaired()}>
                <Text className="text-base text-[#11181C]">Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <DropdownButton
              title={selectedDeviceIndex !== null ? deviceNames[selectedDeviceIndex] : (deviceNames.length > 0 ? 'Select device' : 'No devices')}
              options={deviceNames}
              disabled={deviceNames.length === 0 || isConnected}
              onSelect={(opt) => {
                const idx = deviceNames.indexOf(opt);
                setSelectedDeviceIndex(idx >= 0 ? idx : null);
                console.log('selected', opt, idx);
              }}
            />
          )}

          {/* Single toggle button: Connect or Disconnect depending on state */}
          <TouchableOpacity
            className={`px-3 py-2 border border-slate-300 rounded w-full ${(!isConnected && selectedDeviceIndex === null) ? 'opacity-60' : ''}`}
            onPress={async () => {
              if (isConnected) {
                await disconnectFromDevice();
              } else {
                await connectToSelected();
              }
            }}
            disabled={connecting || (!isConnected && selectedDeviceIndex === null)}
          >
            <Text className="text-lg font-bold text-[#11181C]">{connecting ? 'Connecting...' : (isConnected ? 'Disconnect' : 'Connect')}</Text>
          </TouchableOpacity>

          {/* Keep Refresh as a smaller secondary action (user undecided) */}
          <TouchableOpacity className="px-2 py-1 border border-slate-300 rounded opacity-80" onPress={async () => { await fetchPaired(); }}>
            <Text className="text-base text-[#11181C]">Refresh</Text>
          </TouchableOpacity>

          <TouchableOpacity className="px-3 py-2 border border-slate-300 rounded opacity-80" onPress={() => console.log('open settings')}>
            <Text className="text-lg font-bold text-[#11181C]">Settings</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Right: other options */}
      <View className="w-1/3 p-4 items-center justify-center">
        <View className="flex flex-col items-center space-y-3 w-full">
          <TouchableOpacity
            className={`px-3 py-2 border border-slate-300 rounded w-full ${!isConnected ? 'opacity-60' : ''}`}
            onPress={async () => {
              if (!isConnected) return;
              // cycle modes: off -> on -> auto -> off
              const next: typeof mode = mode === 'off' ? 'on' : mode === 'on' ? 'auto' : 'off';
              setMode(next);
              const letter = next === 'off' ? 'J' : next === 'on' ? 'K' : 'P';
              try {
                await sendCommand(letter);
                console.log('mode switch send', letter, 'mode->', next);
              } catch (e) {
                console.log('mode send failed', e);
              }
            }}
            disabled={!isConnected}
            accessibilityState={{ disabled: !isConnected }}
          >
            <Text className="text-lg font-bold text-center text-[#11181C]">{mode === 'off' ? 'Mode: Off (J)' : mode === 'on' ? 'Mode: On (K)' : 'Mode: Auto (P)'}</Text>
          </TouchableOpacity>

          {/* Right column now only contains auxiliary controls. Dropdown moved to center. */}
          <Text className="text-base opacity-70 text-[#11181C]">Aux</Text>
        </View>
      </View>
    </View>
  );
}
