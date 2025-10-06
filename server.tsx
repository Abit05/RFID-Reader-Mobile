// @ts-nocheck
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors())

const db = mysql.createConnection({
    host : 'localhost',
    user : 'root',
    password : 'yudha050202',
    database : 'rfid',
});

const JWT_SECRET = 'JWT-SECRET-KEY-AUTHENTICATION-EMAIL'

db.connect(err => {
    if (err) throw err;
    console.log('Connected to MySQL database');
});

// First, let's update the database schema
const updateDatabaseSchema = async () => {
    try {
        // Check if columns exist before adding them
        const [columns] = await db.promise().query(`
            SELECT COLUMN_NAME 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'employees' 
            AND TABLE_SCHEMA = 'rfid'
        `);
        
        const columnNames = columns.map(col => col.COLUMN_NAME);
        
        if (!columnNames.includes('email')) {
            await db.promise().query(`
                ALTER TABLE employees 
                ADD COLUMN email VARCHAR(255) UNIQUE
            `);
            console.log('Added email column to employees table');
        }
        
        if (!columnNames.includes('password')) {
            await db.promise().query(`
                ALTER TABLE employees 
                ADD COLUMN password VARCHAR(255)
            `);
            console.log('Added password column to employees table');
        }
        
        if (!columnNames.includes('is_active')) {
            await db.promise().query(`
                ALTER TABLE employees 
                ADD COLUMN is_active BOOLEAN DEFAULT TRUE
            `);
            console.log('Added is_active column to employees table');
        }
        
        if (!columnNames.includes('auth_method')) {
            await db.promise().query(`
                ALTER TABLE employees 
                ADD COLUMN auth_method ENUM('rfid', 'email') DEFAULT 'rfid'
            `);
            console.log('Added auth_method column to employees table');
        }
        
        console.log('Database schema updated successfully');
    } catch (error) {
        console.error('Error updating database schema:', error);
    }
};

// Run schema update on server start
updateDatabaseSchema();

const authenticationToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (!token){
        return res.status(401).json({ error: 'Access token required'});
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if(err) {
            return res.status(403).json({ error: 'Invalid or expired token'});
        }
        req.user = user;
        next();
    });
};

// NFC Login endpoint
app.post('/auth/nfc-login', async (req, res) => {
    const { uid } = req.body;

    if (!uid) {
        return res.status(400).json({ error: 'UID is required' });
    }

    try {
        const [employees] = await db.promise().query(
            'SELECT * FROM employees WHERE uid = ? AND is_active = TRUE',
            [uid]
        );

        if (employees.length === 0) {
            return res.status(401).json({ error: 'Invalid RFID card or employee not found' });
        }

        const employee = employees[0];

        // Generate JWT token
        const token = jwt.sign(
            {
                employeeId: employee.id,
                email: employee.email,
                uid: employee.uid,
                type: 'employee'
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'NFC Login successful',
            token,
            employee: {
                id: employee.id,
                uid: employee.uid,
                first_name: employee.first_name,
                last_name: employee.last_name,
                email: employee.email,
                auth_method: employee.auth_method
            }
        });
    } catch (error) {
        console.error('NFC Login error:', error);
        res.status(500).json({ error: 'Failed to process NFC login' });
    }
});

// Employee Email Login endpoint
app.post('/auth/employee-login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const [employees] = await db.promise().query(
            'SELECT * FROM employees WHERE email = ? AND is_active = TRUE',
            [email]
        );

        if (employees.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const employee = employees[0];

        // Check if employee has password set
        if (!employee.password) {
            return res.status(401).json({ error: 'Email login not enabled for this employee' });
        }

        const isValidPassword = await bcrypt.compare(password, employee.password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const token = jwt.sign(
            {
                employeeId: employee.id,
                email: employee.email,
                uid: employee.uid,
                type: 'employee'
            },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Employee login successful',
            token,
            employee: {
                id: employee.id,
                uid: employee.uid,
                first_name: employee.first_name,
                last_name: employee.last_name,
                email: employee.email,
                auth_method: employee.auth_method
            }
        });
    } catch (error) {
        console.error('Employee login error:', error);
        res.status(500).json({ error: 'Failed to process employee login' });
    }
});

// Register employee with email/password
app.post('/employees/register-with-email', async (req, res) => {
    const { uid, first_name, last_name, email, password } = req.body;

    if (!uid || !first_name || !last_name || !email || !password) {
        return res.status(400).json({ error: 'All fields are required' });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    try {
        // Check if UID already exists
        const [existingByUid] = await db.promise().query('SELECT * FROM employees WHERE uid = ?', [uid]);
        if (existingByUid.length > 0) {
            return res.status(409).json({ error: 'UID_ALREADY_EXISTS' });
        }

        // Check if email already exists
        const [existingByEmail] = await db.promise().query('SELECT * FROM employees WHERE email = ?', [email]);
        if (existingByEmail.length > 0) {
            return res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.promise().query(
            'INSERT INTO employees (uid, first_name, last_name, email, password, auth_method, created_at) VALUES (?, ?, ?, ?, ?, "email", NOW())',
            [uid, first_name, last_name, email, hashedPassword]
        );

        res.json({
            message: 'Employee registered successfully with email authentication',
            employee: {
                id: result.insertId,
                uid,
                first_name,
                last_name,
                email,
                auth_method: 'email'
            }
        });
    } catch (error) {
        console.error('Employee registration error:', error);
        res.status(500).json({ error: 'Failed to register employee' });
    }
});

// Update existing employee endpoint to handle email/password
app.post('/employees', async (req, res) => {
    const { uid, first_name, last_name, email, password } = req.body;

    try {
        const [existing] = await db.promise().query('SELECT * FROM employees WHERE uid = ?', [uid]);
        
        if (existing.length > 0) {
            // Update existing employee
            let updateQuery = 'UPDATE employees SET first_name = ?, last_name = ?';
            let queryParams = [first_name, last_name];
            
            // If email is provided, update it
            if (email) {
                // Check if email is already used by another employee
                const [emailCheck] = await db.promise().query(
                    'SELECT id FROM employees WHERE email = ? AND uid != ?', 
                    [email, uid]
                );
                if (emailCheck.length > 0) {
                    return res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS' });
                }
                updateQuery += ', email = ?';
                queryParams.push(email);
            }
            
            // If password is provided, hash and update it
            if (password) {
                if (password.length < 6) {
                    return res.status(400).json({ error: 'Password must be at least 6 characters long' });
                }
                const hashedPassword = await bcrypt.hash(password, 10);
                updateQuery += ', password = ?, auth_method = "email"';
                queryParams.push(hashedPassword);
            }
            
            updateQuery += ' WHERE uid = ?';
            queryParams.push(uid);
            
            await db.promise().query(updateQuery, queryParams);
            res.json({ message: 'Employee updated successfully', type: 'update' });
        } else {
            // Create new employee
            let insertQuery = 'INSERT INTO employees (uid, first_name, last_name, created_at';
            let valuePlaceholders = '?, ?, ?, NOW()';
            let queryParams = [uid, first_name, last_name];
            
            if (email) {
                // Check if email already exists
                const [emailCheck] = await db.promise().query(
                    'SELECT id FROM employees WHERE email = ?', 
                    [email]
                );
                if (emailCheck.length > 0) {
                    return res.status(409).json({ error: 'EMAIL_ALREADY_EXISTS' });
                }
                
                insertQuery += ', email';
                valuePlaceholders += ', ?';
                queryParams.push(email);
                
                if (password) {
                    if (password.length < 6) {
                        return res.status(400).json({ error: 'Password must be at least 6 characters long' });
                    }
                    const hashedPassword = await bcrypt.hash(password, 10);
                    insertQuery += ', password, auth_method';
                    valuePlaceholders += ', ?, "email"';
                    queryParams.push(hashedPassword);
                }
            }
            
            insertQuery += ') VALUES (' + valuePlaceholders + ')';
            
            await db.promise().query(insertQuery, queryParams);
            res.json({ message: 'Employee added successfully', type: 'insert' });
        }
    } catch (error) {
        console.error('Database error', error);
        res.status(500).json({ error: 'Failed to process employee data' });  
    }
});

// Existing endpoints (keep these as they are)
app.post('/auth/register', async (req, res) => {
    const {email, password} = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required'});
    }

    if (password.length < 6) {
        return res.status(400).json({ error : 'Password must be at least 6 character long' });
    }

    try {
        const[existing] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
        if (existing.length > 0) {
            return res.status(400).json({ error: 'User already exists with this email'});
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const[result] = await db.promise().query(
            'INSERT INTO users (email, password) VALUES (?, ?)',
            [email, hashedPassword]
        );

        const token = jwt.sign(
            {
                userId: result.insertId,
                email: email
            },
            JWT_SECRET,
            {expiresIn: '7d' }
        );
        res.json({
            message: 'User registered successfully',
            token,
            user : {
                id : result.insertId,
                email: email
            }
        });
    } catch (error){
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Failed to register user' });
    }
});

app.post('/auth/login', async (req, res) => {
    const {email, password} = req.body;

    if(!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
    }

    try {
        const[users] = await db.promise().query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password'});
        }

        const user = users[0];

        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Invalid email or password'});
        }

        const token = jwt.sign(
            {
                userId : user.id,
                email : user.email
            },
            JWT_SECRET,
            { expiresIn: '7d'}
        );
        res.json({
            message: 'Login successful',
            token,
            user:{
                id : user.id,
                email : user.email,
                created_at : user.created_at
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Failed to login'});
    }
});

app.get('/auth/profile', authenticationToken, async (req, res) => {
    try {
        const [users] = await db.promise().query(
            'SELECT id, email, created_at FROM users WHERE id = ?',
            [req.user.userId]
        );

        if (users.length === 0) {
            return res.status(404).json({ error: 'User not found'});
        }

        res.json({ user: users[0] });
    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({ error: 'Failed to fetch profile'});
    }
});

app.put('/auth/change-password', authenticationToken, async (req, res) => {
    const {currentPassword, newPassword} = req.body;

    if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: 'Current password and new password are required'});
    }
    if (newPassword.length < 6) {
        return res.status(400).json({ error:'New password must be at least 6 characters long'});
    }

    try {
        const[users] = await db.promise().query('SELECT * FROM users WHERE id = ?', [req.user.userId]);

        if (users.length === 0) {
            return res.status(404).json({error: 'User not found' });
        }

        const user = users[0];

        const isValidPassword = await bcrypt.compare(currentPassword, user.password);
        if (!isValidPassword) {
            return res.status(401).json({ error: 'Current password is incorrect'});
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await db.promise().query(
            'UPDATE users SET password = ? WHERE id = ?',
            [hashedPassword, req.user.userId]
        );

        res.json({ message: 'Password updated successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Failed to change password' });
    }
});

app.get('/', (req, res) => {
    res.json({ message: 'Server is running!'});
});

app.get('/employees', async (req, res) => {
    try {
        const [rows] = await db.promise().query('SELECT * FROM employees');
        res.json({ rows });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Failed to fetch employees' });
    }
});

app.get('/employees/check-uid/:uid', async (req,res) => {
    const {uid} = req.params;

    try {
        const [rows] = await db.promise().query(
            'SELECT * FROM employees WHERE uid = ?', [uid]
        );

        if (rows.length > 0) {
            res.json ({ employee: rows[0], found: true});
        } else {
            res.json ({ employee: null, found: false});
        }
    } catch (error) {
      console.error('Database error:', error);
      res.status(500).json({ error: 'Failed to fetch employee data' });
    }
});

app.delete('/employees/:uid', (req, res) => {
  const uid = req.params.uid;  

  if (!isValidUID(uid)){
    return res.status(400).json({ error: 'Invalid UID format'});
  }
  const query = 'DELETE FROM employees Where uid = ?';

  db.execute(query, [uid], (error, results) => {
    if (error) {
        console.error('Error deleting user:', error);
        return res.status(500).json({ error: 'Failed to delete user'});
    }

    if (results.affectedRows === 0) {
        return res.status(404).json({ error: 'User not found'});
    }
    res.json ({
        message : 'User deleted successfully',
        affectedRows : results.affectedRows 
    });
  });
});

app.put('/employees/:uid/soft-delete', (req,res) => {
    const uid = req.params.uid;

    const query = 'UPDATE employees SET is_active = 0 WHERE uid = ?';
    db.execute(query, [uid], (error,results) => {
        if (error) {
            console.error('Error soft deleting user:', error);
            return res.status(500).json({ error: 'Failed to delete user'});
        }

        if (results.affectedRows === 0) {
            return res.status(404).json({error : 'User not found'});
        }

        res.json({
            message : 'User soft deleted successfully',
            affectedRows : results.affectedRows
        });
    });
});

function isValidUID(uid){
    return uid && typeof uid === 'string' && uid.length > 0;
}

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});