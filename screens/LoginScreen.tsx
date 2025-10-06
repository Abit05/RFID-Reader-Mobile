import { View, StyleSheet, Text, TouchableOpacity, TextInput, Alert, ActivityIndicator} from "react-native";
import { useState } from "react";
import { useAuth } from '../context/AuthContext';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function LoginScreen({ navigation }: { navigation: any }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { login, employeeLogin } = useAuth();

    const handleAuth = async () => {
        if (!email || !password) {
            Alert.alert('Error', 'Please enter both email and password');
            return;
        }

        setIsLoading(true);

        try {
            // Try admin login first
            const adminResponse = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.LOGIN}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password: password
                }),
            });

            if (adminResponse.ok) {
                const adminData = await adminResponse.json();
                await login(adminData.token, { ...adminData.user, type: 'user' });
                Alert.alert('Success', 'Admin login successful!');
                return;
            }

            // If admin login fails, try employee login
            const employeeResponse = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.EMPLOYEE_LOGIN}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password: password
                }),
            });

            if (employeeResponse.ok) {
                const employeeData = await employeeResponse.json();
                await employeeLogin(employeeData.token, { ...employeeData.employee, type: 'employee' });
                Alert.alert('Success', `Welcome ${employeeData.employee.first_name}!`);
            } else {
                const employeeError = await employeeResponse.json();
                Alert.alert('Login Failed', employeeError.error || 'Invalid email or password');
            }
        } catch (error) {
            console.error('Login error:', error);
            Alert.alert(
                'Connection Error', 
                'Failed to connect to server. Please check your connection and try again.'
            );
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.subcontainer}>
                <Text style={styles.title}>Login</Text>
                
                <Text style={styles.label}>Email</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter your email"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoComplete="email"
                />

                <Text style={styles.label}>Password</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter your password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="password"
                />
                
                <TouchableOpacity
                    style={[styles.button, isLoading && styles.buttonDisabled]}
                    onPress={handleAuth}
                    disabled={isLoading}>
                    {isLoading ? (
                        <ActivityIndicator color="#fff"/>
                    ) : (
                        <Text style={styles.buttonText}>
                            Login
                        </Text>
                    )}
                </TouchableOpacity>

                <TouchableOpacity 
                    style={styles.switchButton}
                    onPress={() => navigation.navigate("Register")}>
                    <Text style={styles.switchText}>
                        Don't have an account? Register as Admin
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={[styles.button, styles.nfcButton]}
                    onPress={() => navigation.navigate("NFCLogin")}>
                    <Text style={styles.buttonText}> Login With RFID Card </Text>
                </TouchableOpacity>

                <Text style={styles.note}>
                    Note: This login works for both administrators and employees.
                </Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#001dad',
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    subcontainer: {
        backgroundColor: '#ffffff',
        padding: 30,
        borderRadius: 25,
        width: '90%',
        maxWidth: 400,
        alignItems: 'stretch',
    },
    title: {
        fontSize: 28,
        fontWeight: "bold",
        marginBottom: 30,
        textAlign: 'center',
        color: '#333',
    },
    label: {
        fontSize: 16,
        color: '#666',
        marginBottom: 8,
        fontWeight: '500',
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
    button: {
        backgroundColor: '#007AFF',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 15,
    },
    nfcButton: {
        backgroundColor: '#FF9500',
        marginTop: 10,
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
    note: {
        fontSize: 12,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
        fontStyle: 'italic',
    },
});