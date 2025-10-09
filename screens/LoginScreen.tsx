import { View, StyleSheet, Text, TouchableOpacity, TextInput, Alert, ActivityIndicator} from "react-native";
import { useState } from "react";
import { useAuth } from '../context/AuthContext';
import { API_CONFIG, ENDPOINTS } from '../services/api';

export default function LoginScreen({ navigation }: { navigation: any }) {
    const [loginIdentifier, setLoginIdentifier] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { employeeLogin } = useAuth();
    const [showPassword, setShowPassword] = useState(false);

    const handleAuth = async () => {
        if (!loginIdentifier || !password) {
            Alert.alert('Error', 'Please enter both username/email and password');
            return;
        }

        setIsLoading(true);

        try {
            const emailResponse = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.EMPLOYEE_LOGIN}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    email: loginIdentifier.trim().toLowerCase(),
                    password: password
                }),
            });

            const employeeData = await emailResponse.json();

            if (emailResponse.ok) {
                await employeeLogin(employeeData.token, { ...employeeData.employee, type: 'employee' });
                Alert.alert('Success', `Welcome ${employeeData.employee.first_name} ${employeeData.employee.last_name}!`);
                return;
            }

            await tryLoginWithNameCombination();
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

    const tryLoginWithNameCombination = async () => {
        const nameParts = loginIdentifier.trim().split(/\s+/);
        
        if (nameParts.length >= 2) {
            const firstName = nameParts[0].toLowerCase();
            const lastName = nameParts.slice(1).join(' ').toLowerCase();

            try {
                const employeeResponse = await fetch(`${API_CONFIG.BASE_URL}${ENDPOINTS.AUTH.EMPLOYEE_LOGIN}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        first_name: firstName,
                        last_name: lastName,
                        password: password
                    }),
                });

                if (employeeResponse.ok) {
                    const employeeData = await employeeResponse.json();
                    await employeeLogin(employeeData.token, { ...employeeData.employee, type: 'employee' });
                    Alert.alert('Success', `Welcome ${employeeData.employee.first_name} ${employeeData.employee.last_name}!`);
                    return true;
                } else {
                    const errorData = await employeeResponse.json();
                    Alert.alert('Login Failed', errorData.error || 'Invalid email/username or password');
                    return false;
                }
            } catch (error) {
                console.error('Name login error:', error);
                Alert.alert('Login Failed', 'Invalid email/username or password');
                return false;
            }
        } else {
            Alert.alert('Login Failed', 'Invalid email/username or password');
            return false;
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.subcontainer}>
                <Text style={styles.title}>Login</Text>
                
                <Text style={styles.label}>Email or Username</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Enter your Email or Your Name"
                    value={loginIdentifier}
                    onChangeText={setLoginIdentifier}
                    autoCapitalize="none"
                    keyboardType="default"
                    autoComplete="username"
                    placeholderTextColor='#000'
                />

                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordContainer}>
                    <TextInput
                        style={styles.passwordInput}
                        placeholder="Enter your password"
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry={!showPassword}
                        autoComplete="password"
                        placeholderTextColor='#000'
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
                    style={[styles.button, styles.nfcButton]}
                    onPress={() => navigation.navigate("NFCLogin")}>
                    <Text style={styles.buttonText}> Login With RFID Card </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                    style={styles.switchButton}
                    onPress={() => navigation.navigate("Register")}>
                    <Text style={styles.switchText}>
                        Don't have an account? Register as employee
                    </Text>
                </TouchableOpacity>

                <Text style={styles.note}>
                    Note: You can login using your email Your Name.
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
    passwordContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 2,
        borderColor: '#000',
        borderRadius: 10,
        marginBottom: 15,
        backgroundColor: 'white',
    },
    passwordInput: {
        flex: 1,
        padding: 15,
        fontSize: 16,
        color: '#000',
    },
    showPasswordButton: {
        padding: 15,
        paddingLeft: 10,
    },
    showPasswordText: {
        color: '#007AFF',
        fontWeight: '600',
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
        borderColor: '#000',
        borderRadius: 10,
        padding: 15,
        marginBottom: 10,
        backgroundColor: 'white',
        fontSize: 16,
    },
    button: {
        backgroundColor: '#007AFF',
        padding: 15,
        borderRadius: 10,
        alignItems: 'center',
        marginBottom: 2,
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
        marginTop: 20,
    },
    note: {
        fontSize: 12,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
        fontStyle: 'italic',
    },
});