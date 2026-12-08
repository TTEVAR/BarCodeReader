import { useRef, useState, useCallback } from 'react';
import { StyleSheet, Text, View,  Pressable, useWindowDimensions } from 'react-native';
import {BarcodeScanningResult, CameraView, useCameraPermissions} from 'expo-camera';
import { useFonts } from 'expo-font';

type ScanResult = {
  code: string;
  type: string;
  checksumOk: boolean;
};
function isValidEan(code: string): boolean {
  if (!/^\d+$/.test(code) || (code.length !== 13 && code.length !== 8)) {
    return false;
  }
  const digits = code.split('').map(Number);
  const check = digits.pop() as number;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

const FRAME_W_RATIO = 0.8;
const FRAME_HEIGHT = 160;

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState<ScanResult | null>(null);
  const locked = useRef(false);
  const { width, height } = useWindowDimensions();
  const frame = {
  x: width * (1 - FRAME_W_RATIO) / 2,
  y: (height - FRAME_HEIGHT) / 2,
  w: width * FRAME_W_RATIO,
  h: FRAME_HEIGHT, 
};

 const [fontsLoaded] = useFonts({
      Interceptor: require('./assets/fonts/Interceptor.otf'),
    });

  const candidate = useRef<{ code: string; since: number; last: number } | null>(null);
  const HOLD_MS = 500;
  const GAP_MS = 300;

  const handleScan = useCallback(({ data, type, bounds }: BarcodeScanningResult) => {
    if (locked.current) return;
    const cx = bounds.origin.x + bounds.size.width / 2;
    const cy = bounds.origin.y + bounds.size.height / 2;
    const inside =
      cx >= frame.x && cx <= frame.x + frame.w &&
      cy >= frame.y && cy <= frame.y + frame.h;

    if (!inside) {
      candidate.current = null; 
      return;
    }
      const now = Date.now();
      const c = candidate.current;
    if (!c || c.code !== data || now - c.last > GAP_MS) {
      candidate.current = { code: data, since: now, last: now };
    return;
    }

    c.last = now;

    if (now - c.since >= HOLD_MS) {
      locked.current = true;
      candidate.current = null;
      setResult({ code: data, type, checksumOk: isValidEan(data) });
    }
  }, []);

    const scanAgain = useCallback(() => {
      setResult(null);
      locked.current = false;
      candidate.current = null;
  }, []);


  if (!fontsLoaded) {
      return null;
    }

  if (!permission) {
    return <View style={styles.container} />;
  }

  if (!permission.granted) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.message}>
          Camera access is needed to scan barcodes.
        </Text>
        <Pressable style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow camera</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8'] }}
        onBarcodeScanned={result ? undefined : handleScan}
      />

      {!result && (
        <View style={styles.overlay} pointerEvents="none">
          <View
            style={{
              position: 'absolute',
              left: frame.x,
              top: frame.y,
              width: frame.w,
              height: frame.h,
              borderWidth: 3,
              borderColor: '#10eb08',
              borderRadius: 12,
            }}
          />
          <Text style={styles.hint}>Point camera at an EAN barcode</Text>
        </View>
      )}

      {result && (
        <View style={styles.panel}>
          <Text style={styles.label}>{result.type.toUpperCase()}</Text>
          <Text style={styles.code} selectable>
            {result.code}
          </Text>
          <Text style={result.checksumOk ? styles.ok : styles.warn}>
            {result.checksumOk
              ? 'Check digit is valid'
              : 'Check digit does not match, try scanning again'}
          </Text>
          <Pressable style={styles.button} onPress={scanAgain}>
            <Text style={styles.buttonText}>Scan again</Text>
          </Pressable>
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  message: { color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 16, fontFamily: 'Interceptor' },
  overlay: { alignItems: 'center', justifyContent: 'center' },
  
  hint: { color: '#10eb08', marginTop: 250, fontSize: 17 , fontFamily: 'Interceptor'},
  panel: {
    position: 'absolute',
    top: '40%',
    left: 16,
    right: 16,
    backgroundColor: '#000000',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  label: { fontSize: 10, letterSpacing: 1.5, color: '#06f8f8', marginBottom: 4 , fontFamily: 'Interceptor'},
  code: { fontSize: 25, letterSpacing: 3, color: '#e2a600' , fontFamily: 'Interceptor'},
  ok: { color: '#00ff48', marginTop: 8 , fontFamily: 'Interceptor'},
  warn: { color: '#b3261e', marginTop: 8 , fontFamily: 'Interceptor'},
  button: {
    marginTop: 20,
    backgroundColor: '#ff8800',
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 10,
  },
  buttonText: { color: '#fff', fontSize: 18, fontFamily: 'Interceptor'},
});
