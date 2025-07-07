const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs'); // For password comparison, though hashing is in model
const jwt = require('jsonwebtoken');
const User = require('../models/User'); // User model

// --- Registration Route ---
// POST /auth/register
router.post('/register', async (req, res, next) => {
    const { username, email, password, role, firstName, lastName, studentId, currentGradeLevel, employeeId, department } = req.body;

    // Basic Validation
    if (!username || !email || !password || !role) {
        // In a real app, use a validation library like Joi or express-validator
        return res.status(400).json({ message: 'Please provide username, email, password, and role.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }
    if (!['student', 'teacher', 'admin'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role specified.' });
    }

    try {
        // Check if user already exists
        let user = await User.findOne({ $or: [{ email }, { username }] });
        if (user) {
            return res.status(400).json({ message: 'User with this email or username already exists.' });
        }

        // Create new user object
        const newUserFields = {
            username,
            email,
            password, // Hashing will be handled by the pre-save hook in User model
            role,
            firstName,
            lastName,
        };

        if (role === 'student') {
            newUserFields.studentDetails = { studentId, currentGradeLevel };
        } else if (role === 'teacher') {
            newUserFields.teacherDetails = { employeeId, department };
        }

        user = new User(newUserFields);
        await user.save();

        // Optionally: Generate token and log in user immediately
        // Optionally: Generate token and log in user immediately
        // For now, redirect with success message
        req.flash('success_msg', 'You are now registered and can log in.');
        res.redirect('/login');

    } catch (error) {
        console.error('Registration Error:', error);
        let errorMessages = 'An unknown error occurred during registration.';
        if (error.name === 'ValidationError') {
            errorMessages = Object.values(error.errors).map(val => val.message).join(', ');
        } else if (error.code === 11000) { // Duplicate key error
             errorMessages = 'Username or email already exists.';
        }
        // It's better to redirect back to the form and display errors there.
        // For now, using flash for a generic error message on the redirected page.
        req.flash('error_msg', errorMessages);
        res.redirect('/register'); // Redirect back to register page to show errors
        // A more robust way would be to re-render the register form with errors and old input:
        // return res.render('register', { title: 'Register', error: errorMessages, formData: req.body });
    }
});

// --- Login Route ---
// POST /auth/login
router.post('/login', async (req, res, next) => {
    const { emailOrUsername, password } = req.body;

    if (!emailOrUsername || !password) {
        req.flash('error_msg', 'Please provide both email/username and password.');
        return res.redirect('/login');
    }

    try {
        // Find user by email or username
        const user = await User.findOne({
            $or: [{ email: emailOrUsername.toLowerCase() }, { username: emailOrUsername }]
        }).select('+password');

        if (!user) {
            req.flash('error_msg', 'Invalid credentials. User not found.');
            return res.redirect('/login');
        }

        // Compare password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            req.flash('error_msg', 'Invalid credentials. Password incorrect.');
            return res.redirect('/login');
        }

        if (!user.isActive) {
            req.flash('error_msg', 'Your account is deactivated. Please contact an administrator.');
            return res.redirect('/login');
        }

        // User authenticated, generate JWT
        const payload = {
            user: {
                id: user.id,
                role: user.role,
                username: user.username
            }
        };

        jwt.sign(
            payload,
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '1h' },
            (err, token) => {
                if (err) throw err;
                // Send token in HTTP-only cookie for web clients (more secure)
                res.cookie('token', token, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production', // Use secure cookies in production (HTTPS)
                    maxAge: (process.env.JWT_EXPIRES_IN === '1h' ? 3600000 : 7 * 24 * 60 * 60 * 1000), // ms
                    // sameSite: 'Strict' // Or 'Lax' - helps prevent CSRF
                });

                req.flash('success_msg', 'You are now logged in.');
                res.redirect('/dashboard');
            }
        );

    } catch (error) {
        console.error('Login Error:', error);
        req.flash('error_msg', 'An error occurred during login. Please try again.');
        res.redirect('/login');
    }
});


// --- Logout Route ---
// POST /auth/logout
router.post('/logout', (req, res) => {
    res.cookie('token', '', {
        httpOnly: true,
        expires: new Date(0), // Set cookie to expire immediately
        secure: process.env.NODE_ENV === 'production',
        // sameSite: 'Strict'
    });
    // res.status(200).json({ message: 'Logged out successfully.' });
    // For views-based app, redirect to login or home
    res.redirect('/login');
});


// --- Get Current User (Example of a protected route) ---
// GET /auth/me
// This route would require authentication middleware
const { protect, authorize } = require('../middleware/authMiddleware'); // We will create this

router.get('/me', protect, async (req, res) => {
    // req.user is populated by the 'protect' middleware
    try {
        // Re-fetch user from DB to ensure fresh data, exclude password
        const user = await User.findById(req.user.id).select('-password');
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }
        res.json(user);
    } catch (error) {
        console.error('Get Me Error:', error);
        res.status(500).json({ message: 'Server error while fetching user data.' });
    }
});


module.exports = router;
