import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator
} from 'react-native';
import NfcManager, { NfcEvents } from 'react-native-nfc-manager';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function NFCRegisterScreen({ navigation }: { navigation: any }) {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [scannedUid, setScannedUid] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [hasNfc, setHasNfc] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isCheckingUid, setIsCheckingUid] = useState(false);
  const [uidStatus, setUidStatus] = useState<'available' | 'taken' | null>(null);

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

  // Function to check if UID is already registered using your CHECK_UID endpoint
// Updated checkUidAvailability function with better error handling
  const checkUidAvailability = async (uid: string): Promise<boolean> => {
    try {
      setIsCheckingUid(true);
      
      console.log('Checking UID availability:', uid);
      
      const response = await fetch(
        `${API_CONFIG.BASE_URL}${ENDPOINTS.EMPLOYEES.CHECK_UID}?uid=${encodeURIComponent(uid)}`, 
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('UID check response status:', response.status);
      console.log('UID check response headers:', response.headers);

      // Get the response text to see what the server is returning
      const responseText = await response.text();
      console.log('UID check response text:', responseText);

      let responseData;
      try {
        responseData = responseText ? JSON.parse(responseText) : {};
        console.log('UID check response data:', responseData);
      } catch (parseError) {
        console.error('Error parsing response JSON:', parseError);
        responseData = { error: 'Invalid JSON response' };
      }

      if (response.status === 500) {
        console.error('Server error (500) details:', responseData);
        Alert.alert(
          'Server Error', 
          `UID check service is temporarily unavailable. Error: ${responseData.error || 'Internal server error'}\n\nProceeding with registration - backend will validate UID uniqueness.`,
          [{ text: 'OK' }]
        );
        return true; // Allow proceeding, backend will validate
      }

      if (response.ok) {
        return responseData.available === true;
      } else {
        console.error('Error checking UID:', response.status, responseData);
        // For other errors, allow proceeding with warning
        Alert.alert(
          'Warning', 
          `Cannot verify UID availability (${response.status}). Proceeding with registration - backend will validate.`,
          [{ text: 'OK' }]
        );
        return true;
      }
    } catch (error) {
      console.error('Network error checking UID:', error);
      Alert.alert(
        'Network Warning', 
        'Cannot verify UID availability. Proceeding with registration - backend will validate uniqueness.',
        [{ text: 'OK' }]
      );
      return true;
    } finally {
      setIsCheckingUid(false);
    }
  };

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

  const startNFCScan = async () => {
    if (!hasNfc || !enabled) {
      Alert.alert('NFC Not Available', 'NFC is not supported or not enabled on this device.');
      return;
    }

    setIsScanning(true);
    setUidStatus(null); // Reset status when starting new scan
    
    try {
      await NfcManager.start();
      
      NfcManager.setEventListener(NfcEvents.DiscoverTag, async (tag: any) => {
        console.log('Tag discovered:', tag);
        
        if (tag.id) {
          const uid = convertUidToString(tag.id);
          console.log('Converted UID:', uid);
          
          // Check if UID is available
          const isAvailable = await checkUidAvailability(uid);
          console.log('UID availability:', isAvailable);
          
          if (isAvailable) {
            setScannedUid(uid);
            setUidStatus('available');
            Alert.alert(
              'RFID Card Scanned Successfully', 
              `UID: ${uid}\n\nThis card is available for registration.`,
              [{ text: 'OK' }]
            );
          } else {
            setUidStatus('taken');
            Alert.alert(
              'Card Already Registered', 
              `UID: ${uid}\n\nThis RFID card is already registered to another employee. Please use a different card.`,
              [
                { 
                  text: 'Try Another Card', 
                  onPress: () => {
                    setScannedUid(null);
                    setUidStatus(null);
                    // Optionally restart scanning automatically
                    // startNFCScan();
                  }
                },
                { text: 'Cancel', style: 'cancel' }
              ]
            );
            // Don't set scannedUid if it's taken
            return;
          }
          
          setIsScanning(false);
          NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
          NfcManager.unregisterTagEvent().catch(() => 0);
        }
      });

      NfcManager.setEventListener(NfcEvents.SessionClosed, () => {
        console.log('NFC session closed');
        setIsScanning(false);
      });

      await NfcManager.registerTagEvent();
      
    } catch (error) {
      console.error('NFC scan error:', error);
      Alert.alert('Scan Error', 'Failed to start NFC scanning. Please try again.');
      setIsScanning(false);
    }
  };

  const stopNFCScan = async () => {
    try {
      NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
      await NfcManager.unregisterTagEvent();
      setIsScanning(false);
      setUidStatus(null);
    } catch (error) {
      console.error('Error stopping NFC scan:', error);
    }
  };

  const validateForm = () => {
    const { first_name, last_name, email, password } = formData;

    if (!first_name.trim() || !last_name.trim()) {
      Alert.alert('Error', 'Please enter both first and last name');
      return false;
    }

    if (!email) {
      Alert.alert('Error', 'Please enter email address');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      Alert.alert('Error', 'Please enter a valid email address');
      return false;
    }

    if (!password) {
      Alert.alert('Error', 'Please enter password');
      return false;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return false;
    }

    if (!confirmPassword) {
      Alert.alert('Error', 'Please confirm your password');
      return false;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return false;
    }

    if (!scannedUid) {
      Alert.alert('Error', 'Please scan an RFID card first');
      return false;
    }

    if (uidStatus === 'taken') {
      Alert.alert('Error', 'The scanned RFID card is already registered. Please scan a different card.');
      return false;
    }

    if (uidStatus !== 'available') {
      Alert.alert('Error', 'Please verify the RFID card availability first.');
      return false;
    }

    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) {
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.EMPLOYEES.BASE}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uid: scannedUid,
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          email: formData.email.trim().toLowerCase(),
          password: formData.password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert(
          'Success', 
          `Employee ${formData.first_name} ${formData.last_name} registered successfully with RFID card!`,
          [
            { 
              text: 'OK', 
              onPress: () => navigation.navigate('NFCLogin') 
            },
          ]
        );
        
        // Reset form
        setFormData({ 
          first_name: '', 
          last_name: '', 
          email: '', 
          password: '' 
        });
        setConfirmPassword('');
        setScannedUid(null);
        setUidStatus(null);
      } else {
        if (data.error === 'UID_ALREADY_EXISTS' || data.error?.includes('UID')) {
          Alert.alert(
            'Registration Failed', 
            'This RFID card is already registered to another employee.',
            [
              { text: 'Rescan', onPress: () => {
                setScannedUid(null);
                setUidStatus(null);
              }},
              { text: 'OK', style: 'cancel' }
            ]
          );
          setUidStatus('taken');
        } else if (data.error === 'EMAIL_ALREADY_EXISTS' || data.error?.includes('email')) {
          Alert.alert(
            'Registration Failed', 
            'This email address is already registered to another employee.',
            [
              { 
                text: 'Change Email', 
                onPress: () => {
                  setFormData(prev => ({ ...prev, email: '' }));
                }
              },
              { text: 'OK', style: 'cancel' }
            ]
          );
        } else {
          Alert.alert(
            'Registration Failed', 
            data.error || 'Something went wrong. Please try again.',
            [
              { text: 'Try Again', onPress: () => {} },
              { text: 'Cancel', style: 'cancel' }
            ]
          );
        }
        
        console.log('Registration error:', data.error);
      }
    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert(
        'Network Error', 
        'Failed to connect to server. Please check your internet connection and try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const isFormValid = () => {
    const { first_name, last_name, email, password } = formData;
    return first_name.trim() && 
           last_name.trim() && 
           email.trim() && 
           password.length >= 6 && 
           confirmPassword &&
           password === confirmPassword &&
           scannedUid &&
           uidStatus === 'available';
  };

  const clearScannedCard = () => {
    setScannedUid(null);
    setUidStatus(null);
  };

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
            style={[styles.scanButton, (isScanning || isCheckingUid) && styles.buttonDisabled]}
            onPress={startNFCScan}
            disabled={isScanning || isCheckingUid}
          >
            {isCheckingUid ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator color="#fff" size="small" />
                <Text style={styles.scanButtonText}>Checking UID...</Text>
              </View>
            ) : (
              <Text style={styles.scanButtonText}>
                {isScanning ? 'Scanning... Tap RFID Card' : scannedUid ? 'Rescan RFID Card' : 'Scan RFID Card'}
              </Text>
            )}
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
            <View style={[
              styles.uidDisplay, 
              uidStatus === 'available' && styles.uidAvailable,
              uidStatus === 'taken' && styles.uidTaken
            ]}>
              <View style={styles.uidHeader}>
                <Text style={styles.uidLabel}>Scanned UID:</Text>
                <TouchableOpacity onPress={clearScannedCard} style={styles.clearButton}>
                  <Text style={styles.clearButtonText}>Clear</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.uidValue}>{scannedUid}</Text>
              <Text style={[
                styles.uidStatus,
                uidStatus === 'available' && styles.uidStatusAvailable,
                uidStatus === 'taken' && styles.uidStatusTaken
              ]}>
                {uidStatus === 'available' 
                  ? '✓ Available for registration' 
                  : uidStatus === 'taken'
                  ? '✗ Already registered to another employee'
                  : '⏳ Checking availability...'}
              </Text>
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
          placeholderTextColor='#666'
        />

        <Text style={styles.label}>Last Name *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter last name"
          value={formData.last_name}
          onChangeText={(text) => setFormData(prev => ({ ...prev, last_name: text }))}
          autoCapitalize="words"
          placeholderTextColor='#666'
        />

        <Text style={styles.label}>Email *</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter email address"
          value={formData.email}
          onChangeText={(text) => setFormData(prev => ({ ...prev, email: text }))}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholderTextColor='#666'
        />

        <Text style={styles.label}>Password *</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter password (min. 6 characters)"
            value={formData.password}
            onChangeText={(text) => setFormData(prev => ({ ...prev, password: text }))}
            secureTextEntry={!showPassword}
            autoComplete="password-new"
            placeholderTextColor='#666'
          />
          <TouchableOpacity
            style={styles.showPasswordButton}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Text style={styles.showPasswordText}>
              {showPassword ? 'Hide' : 'Show'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.passwordHint}>
          Password must be at least 6 characters long
        </Text>

        <Text style={styles.label}>Confirm Password *</Text>
        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Confirm your password"
            placeholderTextColor='#666'
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
            autoComplete="password-new"
          />
          <TouchableOpacity
            style={styles.showPasswordButton}
            onPress={() => setShowConfirmPassword(!showConfirmPassword)}
          >
            <Text style={styles.showPasswordText}>
              {showConfirmPassword ? 'Hide' : 'Show'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.registerButton, (!isFormValid() || isLoading) && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={!isFormValid() || isLoading}>
          {isLoading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>Register Employee with RFID</Text>
          )}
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
          2. Wait for the scan confirmation and UID availability check{'\n'}
          3. Only available cards (✓) can be registered{'\n'}
          4. Enter the employee's information{'\n'}
          5. Tap "Register Employee with RFID"{'\n'}
          6. The employee can now login using RFID, email, or name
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
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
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
    marginLeft: 8,
  },
  uidDisplay: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#e9ecef',
    marginTop: 10,
  },
  uidAvailable: {
    borderColor: '#34C759',
    backgroundColor: '#F0FFF4',
  },
  uidTaken: {
    borderColor: '#FF3B30',
    backgroundColor: '#FFF0F0',
  },
  uidHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  uidLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
  },
  clearButton: {
    padding: 4,
    paddingHorizontal: 8,
    backgroundColor: '#6c757d',
    borderRadius: 4,
  },
  clearButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  uidValue: {
    fontSize: 16,
    fontFamily: 'monospace',
    fontWeight: 'bold',
    color: '#007AFF',
    marginBottom: 5,
  },
  uidStatus: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 5,
  },
  uidStatusAvailable: {
    color: '#34C759',
  },
  uidStatusTaken: {
    color: '#FF3B30',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  input: {
    borderWidth: 2,
    borderColor: '#000',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    backgroundColor: 'white',
    fontSize: 16,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#000',
    borderRadius: 10,
    marginBottom: 5,
    backgroundColor: 'white',
  },
  passwordInput: {
    flex: 1,
    padding: 15,
    fontSize: 16,
    color: '#000'
  },
  showPasswordButton: {
    padding: 15,
    paddingLeft: 10,
  },
  showPasswordText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  passwordHint: {
    fontSize: 12,
    color: '#666',
    marginBottom: 20,
    fontStyle: 'italic',
  },
  registerButton: {
    backgroundColor: '#34C759',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 10,
  },
  secondaryButton: {
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#007AFF',
    backgroundColor: 'transparent',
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
    color: '#007AFF',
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