import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ProfileScreen from './screens/ProfileScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import NFCScreen from './screens/NFCScreen';
import NFCRegister from './screens/NFCRegister';

const Stack = createNativeStackNavigator();

function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color="#001dad" />
      <Text style={styles.loadingText}>Loading...</Text>
    </View>
  );
}

function AppNavigator() {
  const { user, isLoading, isAdmin, isEmployee } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  return (
    <Stack.Navigator>
      {user ? (
        // User is logged in
        isAdmin ? (
          // Admin user - show ProfileScreen and NFC Management
          <>
            <Stack.Screen 
              name="Profile" 
              component={ProfileScreen} 
              options={{ headerShown: false }}
            />
            <Stack.Screen 
              name="NFCScreen" 
              component={NFCScreen} 
              options={{ 
                title: 'RFID Management',
                headerBackTitle: 'Back'
              }} 
            />
          </>
        ) : isEmployee ? (
          // Employee user - show ProfileScreen only (no NFC management access)
          <>
            <Stack.Screen 
              name="Profile" 
              component={ProfileScreen} 
              options={{ headerShown: false }}
            />
          </>
        ) : null
      ) : (
        // No user logged in
        <>
          <Stack.Screen 
            name="Login" 
            component={LoginScreen} 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="Register" 
            component={RegisterScreen} 
            options={{ headerShown: false }}
          />
          <Stack.Screen 
            name="NFCLogin" 
            component={NFCScreen} 
            options={{ 
              title: 'RFID Login',
              headerBackTitle: 'Back'
            }}
          />
          <Stack.Screen 
            name="NFCRegister" 
            component={NFCRegister} 
            options={{ 
              title: 'Register RFID Card',
              headerBackTitle: 'Back'
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
});