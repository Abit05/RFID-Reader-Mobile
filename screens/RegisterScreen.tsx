import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function RegisterScreen({ navigation }: { navigation: any }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [registrationType, setRegistrationType] = useState<'admin' | 'employee'>('admin');
  const { login } = useAuth();

  const handleRegister = async () => {
    // Common validations
    if (!email || !password || !confirmPassword) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    // Employee-specific validations
    if (registrationType === 'employee' && (!firstName.trim() || !lastName.trim())) {
      Alert.alert('Error', 'Please enter both first and last name for employee registration');
      return;
    }

    setIsLoading(true);

    try {
      if (registrationType === 'admin') {
        // Admin registration
        const response = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.REGISTER}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            password: password,
          }),
        });

        const data = await response.json();

        if (response.ok) {
          await login(data.token, { ...data.user, type: 'user' });
          Alert.alert('Success', 'Admin account created successfully!');
        } else {
          Alert.alert('Registration Failed', data.error || 'Something went wrong');
        }
      } else {
        // Employee registration - redirect to NFC screen
        Alert.alert(
          'Employee Registration',
          'Employee accounts should be registered through the RFID Management screen where you can assign an RFID card to the employee.',
          [
            { text: 'Cancel', style: 'cancel' },
            { 
              text: 'Go to RFID Management', 
              onPress: () => navigation.navigate('NFCScreen')
            },
          ]
        );
      }
    } catch (error) {
      console.error('Registration error:', error);
      Alert.alert(
        'Connection Error', 
        'Failed to connect to server. Please check your connection.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  // Simplified employee registration without immediate login
  const handleQuickEmployeeSetup = async () => {
    if (!email || !password || !confirmPassword || !firstName.trim() || !lastName.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!email.includes('@')) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters long');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    setIsLoading(true);
    try {
      // Generate a temporary UID for employees without RFID
      const tempUid = `TEMP_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const response = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.EMPLOYEES.REGISTER_WITH_EMAIL}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          uid: tempUid,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim().toLowerCase(),
          password: password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        // Don't try to login automatically - just show success
        Alert.alert(
          'Success', 
          `Employee ${firstName} ${lastName} registered successfully!\n\nThey can now login with their email and password.`,
          [
            { 
              text: 'OK', 
              onPress: () => {
                // Clear form and go to login
                setEmail('');
                setPassword('');
                setConfirmPassword('');
                setFirstName('');
                setLastName('');
                navigation.navigate('Login');
              }
            }
          ]
        );
      } else {
        if (data.error === 'EMAIL_ALREADY_EXISTS') {
          Alert.alert('Error', 'This email is already registered to another employee.');
        } else {
          Alert.alert('Registration Failed', data.error || 'Something went wrong');
        }
      }
    } catch (error) {
      console.error('Employee registration error:', error);
      Alert.alert('Error', 'Failed to register employee. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.scrollContainer}>
      <View style={styles.container}>
        <View style={styles.subcontainer}>
          <Text style={styles.title}>Create Account</Text>

          {/* Registration Type Toggle */}
          <View style={styles.typeToggle}>
            <TouchableOpacity 
              style={[
                styles.typeButton, 
                registrationType === 'admin' && styles.typeButtonActive
              ]}
              onPress={() => setRegistrationType('admin')}
            >
              <Text style={[
                styles.typeButtonText,
                registrationType === 'admin' && styles.typeButtonTextActive
              ]}>
                Admin Account
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[
                styles.typeButton, 
                registrationType === 'employee' && styles.typeButtonActive
              ]}
              onPress={() => setRegistrationType('employee')}
            >
              <Text style={[
                styles.typeButtonText,
                registrationType === 'employee' && styles.typeButtonTextActive
              ]}>
                Employee Account
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.registrationNote}>
            {registrationType === 'admin' 
              ? 'Create an administrator account to manage the system'
              : 'Create an employee account with email authentication'
            }
          </Text>

          {/* Employee-specific fields */}
          {registrationType === 'employee' && (
            <>
              <Text style={styles.label}>First Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter first name"
                placeholderTextColor='#666'
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
              />

              <Text style={styles.label}>Last Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter last name"
                placeholderTextColor='#666'
                value={lastName}
                onChangeText={setLastName}
                autoCapitalize="words"
              />
            </>
          )}

          <Text style={styles.label}>Email *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor='#666'
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />

          <Text style={styles.label}>Password *</Text>
          <TextInput
            style={styles.input}
            placeholder="Create password (min. 6 characters)"
            placeholderTextColor='#666'
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password-new"
          />

          <Text style={styles.label}>Confirm Password *</Text>
          <TextInput
            style={styles.input}
            placeholder="Confirm your password"
            placeholderTextColor='#666'
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoComplete="password-new"
          />

          {registrationType === 'employee' ? (
            <>
              <TouchableOpacity
                style={[styles.button, styles.employeeButton, isLoading && styles.buttonDisabled]}
                onPress={handleQuickEmployeeSetup}
                disabled={isLoading}>
                {isLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Create Employee Account</Text>
                )}
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.button, styles.nfcButton]}
                onPress={() => navigation.navigate('NFCRegister')}>
                <Text style={styles.buttonText}>Register with RFID Card Instead</Text>
              </TouchableOpacity>
            </>
          ) : (
            <TouchableOpacity
              style={[styles.button, styles.adminButton, isLoading && styles.buttonDisabled]}
              onPress={handleRegister}
              disabled={isLoading}>
              {isLoading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Create Admin Account</Text>
              )}
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => navigation.navigate('Login')}>
            <Text style={styles.switchText}>
              Already have an account? Login
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flexGrow: 1,
  },
  container: {
    backgroundColor: '#001dad',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  subcontainer: {
    backgroundColor: '#ffffff',
    padding: 30,
    borderRadius: 25,
    width: '100%',
    maxWidth: 400,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
    color: '#333',
  },
  typeToggle: {
    flexDirection: 'row',
    marginBottom: 15,
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    padding: 4,
  },
  typeButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  typeButtonTextActive: {
    color: 'white',
    fontWeight: 'bold',
  },
  registrationNote: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 20,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  label: {
    fontSize: 16,
    color: '#333',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    borderWidth: 2,
    borderColor: '#ddd',
    color: '#333',
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    backgroundColor: 'white',
    fontSize: 16,
  },
  button: {
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 15,
  },
  adminButton: {
    backgroundColor: '#34C759',
  },
  employeeButton: {
    backgroundColor: '#007AFF',
  },
  nfcButton: {
    backgroundColor: '#FF9500',
  },
  buttonDisabled: {
    backgroundColor: '#CCCCCC',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  switchButton: {
    alignItems: 'center',
    padding: 10,
  },
  switchText: {
    color: '#007AFF',
    fontSize: 16,
    textDecorationLine: 'underline',
  },
});