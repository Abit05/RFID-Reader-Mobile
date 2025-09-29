/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect} from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert} from 'react-native';
import NfcManager, { NfcEvents, Ndef} from 'react-native-nfc-manager';

type Employee = {
  uid: string;
  first_name: string;
  last_name: string;
  phone_number : string;
}

type AppState = {
  data: Employee[];
  loading: boolean;
  error: string | null;
}

export default function NFCScreen (){
  const [hasNfc, setHasNfc] = useState <boolean | null> (null);
  const [enabled, setEnabled] = useState <boolean | null> (null);
  const [tag, setTag] = useState(null);
  const [isReading, setIsReading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]); 
  const addLog = (message: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev.slice(0, 9)]);
  };

  const [state,setState] = useState<AppState>({
    data: [],
    loading: true,
    error: null
  });

  const getErrorMessage = (error : unknown): string => {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    return 'An Unknown Error Occured'
  }

  const fetchData = async () => {
    try {
      const response = await fetch('http://192.168.137.1:5000/employees');
      if (!response.ok) throw new Error('HTTP error! status: ${response.status}');
      const employees: Employee[] = await response.json();
      setState({data : employees, loading: false, error: null});
    } catch (error) {
      setState(prevState => ({...prevState, error : getErrorMessage(error), loading : false}));
    }
  }
  
  useEffect(() => {
    fetchData();
  },[]);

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
    };
  }, []);
  
  const startReading = async () => {
    try {
      setIsReading(true);
      addLog('Starting NFC reading...');
      
      await NfcManager.registerTagEvent();
      
      // eslint-disable-next-line @typescript-eslint/no-shadow
      NfcManager.setEventListener(NfcEvents.DiscoverTag, (tag : any) => {
        addLog('Tag discovered!');
        setTag(tag);
        parseNdefMessage(tag);
      });

      NfcManager.setEventListener(NfcEvents.SessionClosed, () => {
        addLog('Session closed');
        setIsReading(false);
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      Alert.alert('Error', errorMessage);
    }
  };

  const stopReading = async () => {
    try {
      await NfcManager.unregisterTagEvent();
      setIsReading(false);
      addLog('Stopped NFC reading');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      Alert.alert('Error', errorMessage);
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-shadow
  const parseNdefMessage = (tag: { ndefMessage: { payload: Uint8Array<ArrayBufferLike>; }[]; }) => {
    if (tag.ndefMessage && tag.ndefMessage.length > 0) {
      const ndefRecords = tag.ndefMessage.map((record: { payload: Uint8Array<ArrayBufferLike>; }) => {
        try {
          return Ndef.text.decodePayload(record.payload);
        } catch (error) {
          return `Unable to decode: ${JSON.stringify(record)}`;
        }
      });
      addLog(`NDEF Records: ${JSON.stringify(ndefRecords)}`);
    }
  };

  const clearLogs = () => {
    setLogs([]);
  };
  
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
      </View>
    );
  }
  
  return (
    <View style={styles.container}>
      <Text style={styles.title}>NFC Reader</Text>
      <View style={styles.buttonContainer}>
        <TouchableOpacity 
          style={[styles.button, isReading && styles.buttonDisabled]} 
          onPress={startReading}
          disabled={isReading}
        >
          <Text style={styles.buttonText}>
            {isReading ? 'Reading...' : 'Start Reading'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.button, styles.stopButton, !isReading && styles.buttonDisabled]} 
          onPress={stopReading}
          
          disabled={!isReading}
        >
          <Text style={styles.buttonText}>Stop Reading</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.clearButton]} 
          onPress={clearLogs}
        >
          <Text style={styles.buttonText}>Clear Logs</Text>
        </TouchableOpacity>
      </View>
      
      {tag && (
        <View style={styles.tagInfo}>
          <Text style={styles.sectionTitle}>Tag Information:</Text>
          <ScrollView style={styles.tagData}>
            {(() => {
              const tagId = (tag as {id: string}).id;
              // Find employee once instead of multiple times
              const employee = state.data.find(emp => emp.uid === tagId);
              
              return (
                <Text>
                  {tagId} - {employee 
                    ? `${employee.first_name} ${employee.last_name} - ${employee.phone_number}`
                    : 'Unknown Employee'
                  }
                </Text>
              );
            })()}
          </ScrollView>
        </View>
      )}
      
      <View style={styles.logsContainer}>
        <Text style={styles.sectionTitle}>Logs:</Text>
        <ScrollView style={styles.logs}>
          {logs.map((log, index) => (
            <Text key={index} style={styles.logText}>{log}</Text>
          ))}
        </ScrollView>
      </View>
    </View>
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
  errorText: {
    color: 'red',
    textAlign: 'center',
    fontSize: 16,
    marginVertical: 20,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    flexWrap: 'wrap',
  },
  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 8,
    minWidth: 100,
    alignItems: 'center',
    margin: 5,
  },
  stopButton: {
    backgroundColor: '#FF3B30',
  },
  clearButton: {
    backgroundColor: '#8E8E93',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: 'white',
    fontWeight: 'bold',
  },
  tagInfo: {
    flex: 1,
    marginBottom: 20,
  },
  logsContainer: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
    color: '#333',
  },
  tagData: {
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 8,
    maxHeight: 200,
  },
  logs: {
    backgroundColor: 'white',
    padding: 10,
    borderRadius: 8,
    flex: 1,
  },
  logText: {
    fontSize: 12,
    fontFamily: 'monospace',
    marginBottom: 5,
  },
});