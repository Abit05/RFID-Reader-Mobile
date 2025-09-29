/* eslint-disable @typescript-eslint/no-unused-vars */
var express = require('express');
var app = express();

var mysql = require('mysql');
var bodyParser = require('body-parser')

app.use(bodyParser.json({type:'application'}));
app.use(bodyParser. urlencoded({extended:true}));

var con = mysql.createConnection({

    host : 'localhost',
    port : '3306',
    user : 'root',
    password : 'yudha050202',
    database : 'rfid',

});

var server = app.listen(5000, function(){
    var host = server.address().address
    var host = server.address().port
    console.log("start");
});
//@ts-ignore
con.connect(function(error){
    if(error) console.log(error);
    else console.log("connected");

});
//@ts-ignore
app.get('/employees', function(req, res){
    //@ts-ignore
    con.query('select * from employees', function(error,rows){
        if(error) console.log(error);

        else{
            console.log(rows);
            res.send(rows);

        }

    });
});