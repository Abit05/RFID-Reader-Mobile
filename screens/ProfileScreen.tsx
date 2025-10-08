import React from 'react';
import {View,StyleSheet,Text,TouchableOpacity,ScrollView,Alert,} from 'react-native';
import { useAuth } from '../context/AuthContext';

export default function ProfileScreen({ navigation }: { navigation: any }) {
  const { user, logout, isAdmin, isEmployee } = useAuth();

  const handleLogout = async () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive',
          onPress: async () => {
            await logout();
          }
        },
      ]
    );
  };

  const handleNavigateToNFC = () => {
    navigation.navigate('NFCScreen');
  };

  const formatUserData = () => {
    if (!user) return [];
    
    const data = [];
    
    if (isAdmin) {
      data.push(
        { label: 'User Type', value: 'Administrator' },
        { label: 'User ID', value: user.id.toString() },
        { label: 'Email', value: user.email },
        { label: 'Account Type', value: user.type }
      );
      
      if (user.created_at) {
        data.push({ label: 'Created At', value: new Date(user.created_at).toLocaleString() });
      }
    } else if (isEmployee) {
      const employee = user as any;
      data.push(
        { label: 'User Type', value: 'Employee' },
        { label: 'Employee ID', value: employee.id?.toString() || 'N/A' },
        { label: 'RFID UID', value: employee.uid || 'N/A' },
        { label: 'First Name', value: employee.first_name || 'N/A' },
        { label: 'Last Name', value: employee.last_name || 'N/A' },
        { label: 'Email', value: employee.email || 'Not set' },
        { label: 'Authentication Method', value: employee.auth_method === 'rfid' ? 'RFID Card' : 'Email/Password' },
        { label: 'Account Type', value: employee.type }
      );
      
      if (employee.created_at) {
        data.push({ label: 'Registered At', value: new Date(employee.created_at).toLocaleString() });
      }
    }
    
    return data;
  };

  const userData = formatUserData();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>
          {isAdmin ? 'Admin Profile' : 'Employee Profile'}
        </Text>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Text style={styles.logoutButtonText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Admin-only NFC Management Button */}
      {isAdmin && (
        <View style={styles.actionsContainer}>
          <TouchableOpacity style={styles.nfcButton} onPress={handleNavigateToNFC}>
            <Text style={styles.nfcButtonText}>RFID Management</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* User Data Display */}
      <ScrollView style={styles.content}>
        <View style={styles.dataCard}>
          <Text style={styles.cardTitle}>Account Information</Text>
          
          {userData.map((item, index) => (
            <View 
              key={index} 
              style={[
                styles.dataRow,
                index === userData.length - 1 && styles.lastDataRow
              ]}
            >
              <Text style={styles.dataLabel}>{item.label}:</Text>
              <Text style={styles.dataValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        {/* Quick Info */}
        <View style={styles.infoCard}>
          <Text style={styles.cardTitle}>Quick Info</Text>
          <View style={styles.infoContent}>
            <Text style={styles.infoText}>
              {isAdmin 
                ? 'You have administrator access to manage employees and RFID cards.' 
                : 'You can login using your RFID card or email/password.'
              }
            </Text>
            {isEmployee && (
              <Text style={styles.infoNote}>
                Note: Contact administrator to update your information.
              </Text>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    backgroundColor: '#001dad',
    padding: 20,
    paddingTop: 60,
    paddingBottom: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
  },
  logoutButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  logoutButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 14,
  },
  actionsContainer: {
    padding: 20,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  nfcButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  nfcButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 20,
  },
  dataCard: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 0,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
    overflow: 'hidden',
  },
  infoCard: {
    backgroundColor: 'white',
    borderRadius: 10,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 15,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  lastDataRow: {
    borderBottomWidth: 0,
  },
  dataLabel: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
    flex: 1,
  },
  dataValue: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  infoContent: {
    backgroundColor: '#f8f9fa',
    padding: 15,
    borderRadius: 8,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 10,
  },
  infoNote: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    lineHeight: 16,
  },
});