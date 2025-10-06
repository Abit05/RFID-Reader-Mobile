/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect} from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert} from 'react-native';
import NfcManager, { NfcEvents, TagEvent} from 'react-native-nfc-manager';
import { useAuth } from '../context/AuthContext';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function NFCLoginScreen({ navigation }: { navigation: any }) {
  const { employeeLogin } = useAuth();
  const [hasNfc, setHasNfc] = useState <boolean | null> (null);
  const [enabled, setEnabled] = useState <boolean | null> (null);
  const [isReading, setIsReading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]); 

  const convertUidToString = (uid: any): string => {
    try {
      if (typeof uid === 'string') {
        return uid;
      } else if (Array.isArray(uid)) {
        return uid.map(byte => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();
      } else if (typeof uid === 'object' && uid.value) {
        return convertUidToString(uid.value);
      } else {
        addLog(`UID format: ${typeof uid}, value: ${JSON.stringify(uid)}`);
        return String(uid);
      }
    } catch (error) {
      addLog(`Error converting UID: ${error}`);
      return 'unknown';
    }
  };

  const addLog = (message: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev.slice(0, 9)]);
  };  

  const getErrorMessage = (error : unknown): string => {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    return 'An Unknown Error Occured';
  };

  const handleNFCLogin = async (uid: string) => {
    try {
      addLog(`Attempting NFC login with UID: ${uid}`);
      
      const response = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.NFC_LOGIN}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ uid }),
      });

      const data = await response.json();

      if (response.ok) {
        await employeeLogin(data.token, { ...data.employee, type: 'employee' });
        addLog(`NFC Login successful: ${data.employee.first_name} ${data.employee.last_name}`);
        Alert.alert('Success', `Welcome ${data.employee.first_name} ${data.employee.last_name}!`);
      } else {
        addLog(`NFC Login failed: ${data.error}`);
        
        if (data.error.includes('not found')) {
          Alert.alert(
            'RFID Not Registered',
            'This RFID card is not registered to any employee. Please contact administrator.',
            [
              { text: 'OK', style: 'default' },
            ]
          );
        } else {
          Alert.alert('Login Failed', data.error);
        }
      }
    } catch (error) {
      addLog(`NFC Login error: ${error}`);
      Alert.alert('Error', 'Failed to process NFC login');
    }
  };

  const startReading = async () => {
    try {
      setIsReading(true);
      addLog('Starting NFC reading for login...');
      
      await NfcManager.registerTagEvent();
      
      NfcManager.setEventListener(NfcEvents.DiscoverTag, (discoveredTag: TagEvent) => {
        addLog('RFID tag discovered!');
        if (discoveredTag.id) {
          const uid = convertUidToString(discoveredTag.id);
          handleNFCLogin(uid);
        }
        stopReading();
      });

      NfcManager.setEventListener(NfcEvents.SessionClosed, () => {
        addLog('NFC session closed');
        setIsReading(false);
      });

    } catch (error) {
      const errorMessage = getErrorMessage(error);
      Alert.alert('Error', errorMessage);
      setIsReading(false);
    }
  };

  const stopReading = async () => {
    try {
      await NfcManager.unregisterTagEvent();
      setIsReading(false);
      addLog('Stopped NFC reading');
    } catch (error) {
      const errorMessage =  getErrorMessage(error);
      Alert.alert('Error', errorMessage);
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
          addLog(`NFC supported: ${supported}, enabled: ${nfcEnabled}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        Alert.alert('Error', errorMessage);
      }
    };

    checkNfc();

    return () => {
      NfcManager.setEventListener(NfcEvents.DiscoverTag, null);
      NfcManager.setEventListener(NfcEvents.SessionClosed, null);
      stopReading();
    };
  }, []);

  if (hasNfc === null) {
    return (
      <View style={styles.container}>
        <Text>Checking NFC support...</Text>
      </View>
    );
  }

  if (!hasNfc) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>NFC is not supported on this device</Text>
        <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!enabled) {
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
    <ScrollView>
      <View style={styles.container}>
        <Text style={styles.title}>RFID Login</Text>
        
        {/* Login Section */}
        <View style={styles.loginSection}>
          <Text style={styles.sectionTitle}>Tap Your RFID Card to Login</Text>
          <Text style={styles.instructions}>
            Hold your RFID card near the back of your device to login automatically.
          </Text>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={[styles.button, isReading && styles.buttonDisabled]} 
              onPress={startReading}
              disabled={isReading}
            >
              <Text style={styles.buttonText}>
                {isReading ? 'Reading... Tap RFID Card' : 'Start RFID Login'}
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.button, styles.secondaryButton]} 
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.buttonText}>Login with Email Instead</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={[styles.button, styles.outlineButton]} 
              onPress={() => navigation.goBack()}
            >
              <Text style={styles.outlineButtonText}>Back to Main Login</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Logs Section */}
        <View style={styles.logsSection}>
          <Text style={styles.sectionTitle}>Activity Log</Text>
          <TouchableOpacity style={[styles.button, styles.clearButton]} onPress={() => setLogs([])}>
            <Text style={styles.buttonText}>Clear Logs</Text>
          </TouchableOpacity>
          <ScrollView style={styles.logs}>
            {logs.map((log, index) => (
              <Text key={index} style={styles.logText}>{log}</Text>
            ))}
          </ScrollView>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  loginSection: {
    marginBottom: 20,
    padding: 20,
    backgroundColor: 'white',
    borderRadius: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
    textAlign: 'center',
  },
  instructions: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  buttonContainer: {
    gap: 10,
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryButton: {
    backgroundColor: '#34C759',
  },
  outlineButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#007AFF',
  },
  clearButton: {
    backgroundColor: '#8E8E93',
  },
  buttonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  outlineButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  logsSection: {
    marginBottom: 20,
  },
  logs: {
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 8,
    maxHeight: 200,
  },
  logText: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginBottom: 5,
    color: '#666',
  },
  errorText: {
    color: 'red',
    textAlign: 'center',
    fontSize: 16,
    marginVertical: 20,
  },
});