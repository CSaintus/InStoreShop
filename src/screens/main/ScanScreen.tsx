// src/screens/main/ScanScreen.tsx - FIXED (No warnings)
import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { useCartStore } from '../../stores/cart.store';
import { useStoreStore } from '../../stores/store.store';

const { width, height } = Dimensions.get('window');

export const ScanScreen = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const { addItem } = useCartStore();
  const { selectedStore } = useStoreStore();

  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Ionicons name="camera-outline" size={80} color="#007AFF" />
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionText}>
          We need camera access to scan product barcodes
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={requestPermission}
        >
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned) return;
    
    setScanned(true);
    setLoading(true);

    try {
      // Look up product by barcode
      const { data: product, error } = await supabase
        .from('products')
        .select('*')
        .eq('barcode', data)
        .single();

      if (error || !product) {
        Alert.alert(
          'Product Not Found',
          `Barcode: ${data}\n\nThis product is not in our system yet.`,
          [{ text: 'OK', onPress: () => setScanned(false) }]
        );
        return;
      }

      // Check if product is available at selected store
      if (selectedStore) {
        const { data: inventory } = await supabase
          .from('store_inventory')
          .select('quantity, price')
          .eq('store_id', selectedStore.id)
          .eq('product_id', product.id)
          .single();

        if (!inventory || inventory.quantity === 0) {
          Alert.alert(
            'Out of Stock',
            `${product.name} is currently out of stock at this location.`,
            [{ text: 'OK', onPress: () => setScanned(false) }]
          );
          return;
        }
      }

      // Add to cart
      await addItem(product, 1);

      Alert.alert(
        'Added to Cart! ✓',
        `${product.name}\n$${product.price.toFixed(2)}`,
        [
          {
            text: 'Scan Another',
            onPress: () => setScanned(false),
            style: 'cancel',
          },
          {
            text: 'View Cart',
            onPress: () => {
              // Navigation will be handled by parent
              setScanned(false);
            },
          },
        ]
      );
    } catch (error) {
      console.error('Error scanning barcode:', error);
      Alert.alert('Error', 'Failed to process barcode', [
        { text: 'OK', onPress: () => setScanned(false) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Camera (no children!) */}
      <CameraView
        style={styles.camera}
        facing="back"
        enableTorch={flashOn}
        onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        barcodeScannerSettings={{
          barcodeTypes: [
            'ean13',
            'ean8',
            'upc_a',
            'upc_e',
            'code128',
            'code39',
            'qr',
          ],
        }}
      />

      {/* Overlay - OUTSIDE camera using absolute positioning */}
      <View style={styles.overlay} pointerEvents="box-none">
        {/* Top section */}
        <View style={styles.topSection}>
          <Text style={styles.instructionText}>
            Point camera at product barcode
          </Text>
          {selectedStore && (
            <View style={styles.storeTag}>
              <Ionicons name="storefront" size={16} color="#fff" />
              <Text style={styles.storeTagText}>{selectedStore.name}</Text>
            </View>
          )}
        </View>

        {/* Scanning frame */}
        <View style={styles.scanFrame} pointerEvents="none">
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />
          
          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#FFD700" />
              <Text style={styles.loadingText}>Processing...</Text>
            </View>
          )}
        </View>

        {/* Bottom section */}
        <View style={styles.bottomSection}>
          {/* Flash toggle */}
          <TouchableOpacity
            style={styles.flashButton}
            onPress={() => setFlashOn(!flashOn)}
          >
            <Ionicons
              name={flashOn ? 'flash' : 'flash-off'}
              size={32}
              color="#fff"
            />
            <Text style={styles.flashText}>
              {flashOn ? 'Flash On' : 'Flash Off'}
            </Text>
          </TouchableOpacity>

          {/* Manual barcode entry */}
          <TouchableOpacity
            style={styles.manualButton}
            onPress={() => {
              Alert.alert(
                'Manual Entry',
                'Manual barcode entry coming soon!',
                [{ text: 'OK' }]
              );
            }}
          >
            <Ionicons name="keypad-outline" size={24} color="#fff" />
            <Text style={styles.manualText}>Enter Code</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Scan indicator */}
      {scanned && (
        <View style={styles.scannedIndicator}>
          <Ionicons name="checkmark-circle" size={60} color="#34C759" />
          <Text style={styles.scannedText}>Barcode Scanned!</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  camera: {
    flex: 1,
  },
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginTop: 20,
    marginBottom: 12,
  },
  permissionText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  permissionButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topSection: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 20,
  },
  instructionText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
  storeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,122,255,0.8)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginTop: 12,
    gap: 6,
  },
  storeTagText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  scanFrame: {
    width: width * 0.7,
    height: width * 0.7 * 0.6,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#FFD700',
    borderWidth: 4,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  loadingOverlay: {
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomSection: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: 40,
  },
  flashButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    gap: 4,
  },
  flashText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  manualButton: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    gap: 4,
  },
  manualText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  scannedIndicator: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -30 }, { translateY: -30 }],
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    padding: 20,
    borderRadius: 20,
  },
  scannedText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 8,
  },
});