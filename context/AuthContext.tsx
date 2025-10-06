import React, { createContext, useState, useContext, useEffect, ReactNode, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';


type User = {
  id: number;
  email: string;
  created_at?: string;
  type: 'user';
};

type Employee = {
  id: number;
  uid: string;
  first_name: string;
  last_name: string;
  email?: string;
  auth_method: 'rfid' | 'email';
  type: 'employee';
  created_at?: string;
};

type AuthContextType = {
  user: User | Employee | null;
  isLoading: boolean;
  login: (token: string, userData: User) => Promise<void>;
  employeeLogin: (token: string, employeeData: Employee) => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  getAuthHeaders: () => Promise<HeadersInit_>;
  isAdmin: boolean;
  isEmployee: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | Employee | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Helper properties
  const isAdmin = user?.type === 'user';
  const isEmployee = user?.type === 'employee';

  const login = async (token: string, userData: User) => {
    try {
      await AsyncStorage.setItem('userToken', token);
      await AsyncStorage.setItem('userData', JSON.stringify(userData));
      setUser(userData);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const employeeLogin = async (token: string, employeeData: Employee) => {
    try {
      await AsyncStorage.setItem('userToken', token);
      await AsyncStorage.setItem('userData', JSON.stringify(employeeData));
      setUser(employeeData);
    } catch (error) {
      console.error('Employee login error:', error);
      throw error;
    }
  };

  const logout = useCallback(async () => {
    try {
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('userData');
      setUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      const userData = await AsyncStorage.getItem('userData');
      
      if (token && userData) {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
      }
    } catch (error) {
      console.error('Auth check error:', error);
      await logout();
    } finally {
      setIsLoading(false);
    }
  }, [logout]);

  const getAuthHeaders = async (): Promise<HeadersInit_> => {
    const token = await AsyncStorage.getItem('userToken');
    return {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  };

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <AuthContext.Provider value={{ 
      user, 
      isLoading, 
      login, 
      employeeLogin,
      logout, 
      checkAuth,
      getAuthHeaders,
      isAdmin,
      isEmployee
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};