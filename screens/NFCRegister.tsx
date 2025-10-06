import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import NfcManager, { NfcEvents } from 'react-native-nfc-manager';
import { useAuth } from '../context/AuthContext';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function NFCRegisterScreen({ navigation }: { navigation: any }) {
  const { getAuthHeaders } = useAuth();
  
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [scannedUid, setScannedUid] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [hasNfc, setHasNfc] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);

  // Convert UID to string format
  const convertUidToString = (uid: any): string => {
    try {
      if (typeof uid === 'string') {
        return uid;
      } else if (Array.isArray(uid)) {
        return uid.map(byte => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();
      } else if (typeof uid === 'object' && uid.value) {
        return convertUidToString(uid.value);
      } else {
        return String(uid);
      }
    } catch (error) {
      console.error('Error converting UID:', error);
      return 'unknown';
    }
  };

  // Check NFC support
  useEffect(() => {
    const checkNfc = async () => {
      try {
        const supported = await NfcManager.isSupported();
        setHasNfc(supported);
        
        if (supported) {
          const nfcEnabled = await NfcManager.isEnabled();
          setEnabled(nfcEnabled);
        }
      } catch (error) {
        console.error('NFC check error:', error);
      }
    };

    checkNfc();

    return () => {
      NfcManager.cancelTechnologyRequest().catch(() => 0);
    };
  }, []);

  // Start NFC scanning
  const startNFCScan = async () => {
    if (!hasNfc || !enabled) {
      Alert.alert('NFC Not Available', 'NFC is not supported or not enabled on this device.');
      return;
    }

    setIsScanning(true);
    
    try {
      await NfcManager.start();
      
      // Register for tag discovery
      NfcManager.setEventListener(NfcEvents.DiscoverTag, (tag: any) => {
        console.log('Tag discovered:', tag);
        
        if (tag.id) {
          const uid = convertUidToString(tag.id);
          setScannedUid(uid);
          setIsScanning(false);
          Alert.alert('RFID Card Scanned', `UID: ${uid}`);
          
          // Stop listening after successful scan
          NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
          NfcManager.unregisterTagEvent().catch(() => 0);
        }
      });

      NfcManager.setEventListener(NfcEvents.SessionClosed, () => {
        console.log('NFC session closed');
        setIsScanning(false);
      });

      // Start tag discovery
      await NfcManager.registerTagEvent();
      
    } catch (error) {
      console.error('NFC scan error:', error);
      Alert.alert('Scan Error', 'Failed to start NFC scanning. Please try again.');
      setIsScanning(false);
    }
  };

  // Stop NFC scanning
  const stopNFCScan = async () => {
    try {
      NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
      await NfcManager.unregisterTagEvent();
      setIsScanning(false);
    } catch (error) {
      console.error('Error stopping NFC scan:', error);
    }
  };

  const handleRegister = async () => {
    const { first_name, last_name } = formData;

    if (!first_name || !last_name) {
      Alert.alert('Error', 'Please enter both first and last name');
      return;
    }

    if (!scannedUid) {
      Alert.alert('Error', 'Please scan an RFID card first');
      return;
    }

    setIsLoading(true);

    try {
      const headers = await getAuthHeaders();
      const response = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.EMPLOYEES.BASE}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({
          uid: scannedUid,
          first_name: first_name.trim(),
          last_name: last_name.trim(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert(
          'Success', 
          `Employee ${first_name} ${last_name} registered successfully with RFID card!`,
          [
            { 
              text: 'OK', 
              onPress: () => navigation.navigate('NFCLogin') 
            },
          ]
        );
        
        // Reset form
        setFormData({ first_name: '', last_name: '' });
        setScannedUid(null);
      } else {
        if (data.error === 'UID_ALREADY_EXISTS') {
          Alert.alert('Error', 'This RFID card is already registered to another employee.');
        } else {
          Alert.alert('Registration Failed', data.error || 'Something went wrong');
        }
      }
    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert('Error', 'Failed to register employee');
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid = () => {
    return formData.first_name.trim() && formData.last_name.trim() && scannedUid;
  };

  // Show NFC not supported message
  if (hasNfc === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>NFC is not supported on this device</Text>
        <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Show NFC not enabled message
  if (enabled === false) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>NFC is not enabled. Please enable NFC in settings.</Text>
        <TouchableOpacity style={styles.button} onPress={() => NfcManager.goToNfcSetting()}>
          <Text style={styles.buttonText}>Open NFC Settings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.secondaryButton]} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Register RFID Card</Text>
      
      <View style={styles.card}>
        {/* RFID Scan Section */}
        <View style={styles.scanSection}>
          <Text style={styles.sectionTitle}>Scan RFID Card</Text>
          <Text style={styles.scanInstructions}>
            Hold an RFID card near the back of your device to scan it.
          </Text>
          
          <TouchableOpacity
            style={[styles.scanButton, isScanning && styles.buttonDisabled]}
            onPress={startNFCScan}
            disabled={isScanning}
          >
            <Text style={styles.scanButtonText}>
              {isScanning ? 'Scanning... Tap RFID Card' : scannedUid ? 'Rescan RFID Card' : 'Scan RFID Card'}
            </Text>
          </TouchableOpacity>

          {isScanning && (
            <TouchableOpacity
              style={[styles.button, styles.stopButton]}
              onPress={stopNFCScan}
            >
              <Text style={styles.buttonText}>Stop Scanning</Text>
            </TouchableOpacity>
          )}
          
          {scannedUid && (
            <View style={styles.uidDisplay}>
              <Text style={styles.uidLabel}>Scanned UID:</Text>
              <Text style={styles.uidValue}>{scannedUid}</Text>
            </View>
          )}
        </View>

        {/* Employee Information */}
        <Text style={styles.sectionTitle}>Employee Information</Text>
        
        <Text style={styles.label}>First Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter first name"
          value={formData.first_name}
          onChangeText={(text) => setFormData(prev => ({ ...prev, first_name: text }))}
          autoCapitalize="words"
        />

        <Text style={styles.label}>Last Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter last name"
          value={formData.last_name}
          onChangeText={(text) => setFormData(prev => ({ ...prev, last_name: text }))}
          autoCapitalize="words"
        />

        <TouchableOpacity
          style={[styles.registerButton, (!isFormValid() || isLoading) && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={!isFormValid() || isLoading}>
          <Text style={styles.buttonText}>
            {isLoading ? 'Registering...' : 'Register Employee with RFID'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => navigation.goBack()}>
          <Text style={styles.secondaryButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.noteSection}>
        <Text style={styles.noteTitle}>How to Register:</Text>
        <Text style={styles.noteText}>
          1. Tap "Scan RFID Card" and hold an RFID card near your device{'\n'}
          2. Wait for the scan confirmation{'\n'}
          3. Enter the employee's first and last name{'\n'}
          4. Tap "Register Employee with RFID"{'\n'}
          5. The employee can now login by tapping their RFID card
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#f5f5f5',
    padding: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20,
    color: '#333',
  },
  card: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 10,
    marginBottom: 20,
  },
  scanSection: {
    marginBottom: 25,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
  },
  scanInstructions: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
    textAlign: 'center',
    lineHeight: 20,
  },
  scanButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  stopButton: {
    backgroundColor: '#FF3B30',
  },
  scanButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  uidDisplay: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
    marginTop: 10,
  },
  uidLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  uidValue: {
    fontSize: 16,
    fontFamily: 'monospace',
    fontWeight: 'bold',
    color: '#007AFF',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 2,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    backgroundColor: 'white',
    fontSize: 16,
  },
  registerButton: {
    backgroundColor: '#34C759',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryButton: {
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#8E8E93',
  },
  buttonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButtonText: {
    color: '#8E8E93',
    fontSize: 16,
    fontWeight: 'bold',
  },
  noteSection: {
    backgroundColor: '#E3F2FD',
    padding: 15,
    borderRadius: 10,
    borderLeftWidth: 4,
    borderLeftColor: '#2196F3',
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1976D2',
    marginBottom: 10,
  },
  noteText: {
    fontSize: 14,
    color: '#1976D2',
    lineHeight: 20,
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    fontSize: 16,
    marginVertical: 20,
  },
});