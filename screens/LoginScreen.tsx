import { View, StyleSheet, Text, Button } from "react-native";

export default function AboutScreen({navigation} : {navigation : any}){
    return (
        <View style = {styles.container}>
            <Text style = {styles.text}> Login Screen</Text>
            <Button title = "Login With NFC" onPress={() => navigation.navigate ("NFCScreen")}/>
        </View>
    )
}

const styles = StyleSheet.create({
    container:{
        flex : 1,
        alignItems : "center",
        justifyContent : "center",
    },
    text : {
        fontSize : 24,
        fontWeight : "bold",
        marginBottom : 16,
    },
});