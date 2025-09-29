import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import NFCScreen from "./screens/NFCScreen";
import LoginScreen from "./screens/LoginScreen";

const Stack = createNativeStackNavigator();

export default function App() {
    return(
        <NavigationContainer>
            <Stack.Navigator initialRouteName="Login">
                <Stack.Screen name="NFCScreen" component = {NFCScreen} options={{headerShown : false}}/>
                <Stack.Screen name="Login" component = {LoginScreen} options={{headerShown : false}}/>
            </Stack.Navigator>               
        </NavigationContainer>
    );
}
