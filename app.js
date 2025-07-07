const express = require('express');
const path = require('path');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables from .env file
dotenv.config();

const jwt = require('jsonwebtoken'); // Added for global user middleware
const session = require('express-session');
const flash = require('connect-flash');
const helmet = require('helmet'); // Import helmet

// Import Auth Middleware
const { protect, authorize } = require('./middleware/authMiddleware');
const User = require('./models/User'); // For fetching user details for profile page

const app = express();

// Use Helmet for security headers! Best to use it early.
// Default configuration is good for most cases.
// You can customize it if needed, e.g., app.use(helmet.contentSecurityPolicy({...}));
app.use(helmet());

const PORT = process.env.PORT || 3000;

// Database Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/school_lms_db';
mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
    useFindAndModify: false
})
.then(() => console.log('MongoDB Connected Successfully!'))
.catch(err => console.error('MongoDB Connection Error:', err));

// Middleware
app.use(express.json()); // For parsing application/json
app.use(express.urlencoded({ extended: false })); // For parsing application/x-www-form-urlencoded
app.use(cookieParser()); // For parsing cookies

// Express session middleware
app.use(session({
    secret: process.env.SESSION_SECRET || 'a fallback session secret', // Should be in .env
    resave: false,
    saveUninitialized: true,
    cookie: { secure: process.env.NODE_ENV === 'production' } // Use secure cookies in production
}));

// Connect flash middleware
app.use(flash());

// Global middleware to make flash messages and user available to all templates
app.use((req, res, next) => {
    res.locals.success_msg = req.flash('success_msg');
    res.locals.error_msg = req.flash('error_msg');
    res.locals.error = req.flash('error'); // For passport compatibility or general errors
    // User is already being set by the JWT middleware below,
    // but if not using JWT for some views or if session stores user, this is a place for it.
    next();
});

// Middleware to make user available in all view templates if logged in (JWT based)
// This needs to run after cookieParser and potentially after initial auth setup (like JWT verification if not handled per route)
// For server-side rendering, the `protect` middleware on specific routes handles populating req.user.
// This is a simpler global way if you always want `user` available, even if null.
app.use(async (req, res, next) => {
    if (req.cookies && req.cookies.token) {
        try {
            const decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
            // Ensure you are fetching only necessary, non-sensitive info
            const currentUser = await User.findById(decoded.user.id).select('username role fullName profileImage studentDetails teacherDetails email dateJoined'); // Added more fields
            if (currentUser && currentUser.isActive) {
                req.user = currentUser; // Make user object available in req
                res.locals.user = currentUser; // Make user object available in all EJS templates
            } else {
                // Invalid token or user not active, clear cookie
                res.clearCookie('token');
                req.user = null;
                res.locals.user = null;
            }
        } catch (err) {
            // Token verification failed
            res.clearCookie('token');
            req.user = null;
            res.locals.user = null;
        }
    } else {
        req.user = null;
        res.locals.user = null;
    }
    next();
});


app.use(express.static(path.join(__dirname, 'public'))); // Serve static files from 'public'
app.use('/uploads', express.static(path.join(__dirname, 'uploads'))); // Serve static files from 'uploads'

// View engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');

// Import Routers
const authRoutes = require('./routes/auth');
// const indexRoutes = require('./routes/index');

// Basic Page Routes
app.get('/', (req, res) => res.render('index', { title: 'Home', currentPath: req.path }));
app.get('/about', (req, res) => res.render('about', { title: 'About Us', currentPath: req.path }));
app.get('/academics', (req, res) => res.render('academics', { title: 'Academics', currentPath: req.path }));
app.get('/admissions', (req, res) => res.render('admissions', { title: 'Admissions', currentPath: req.path }));
app.get('/news', (req, res) => res.render('news', { title: 'News & Events', currentPath: req.path }));
app.get('/contact', (req, res) => res.render('contact', { title: 'Contact Us', currentPath: req.path }));

// POST route for contact form submission
app.post('/contact/send', (req, res) => {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message) {
        req.flash('error_msg', 'All fields are required.');
        // To repopulate form, you'd typically store req.body in session temporarily if redirecting,
        // or re-render. For flash with redirect, repopulation is harder without more setup.
        // For simplicity, we'll lose form data on redirect with validation error here.
        // A better UX would involve AJAX or re-rendering with errors and old input.
        return res.redirect('/contact');
    }

    console.log('--- Contact Form Submission ---');
    console.log('Name:', name);
    console.log('Email:', email);
    console.log('Subject:', subject);
    console.log('Message:', message);
    console.log('-----------------------------');

    req.flash('success_msg', 'Thank you for your message! We will get back to you soon.');
    res.redirect('/contact');
});

// Auth Routes
app.use('/auth', authRoutes); // Note: /auth/me is already protected in auth.js

// Login and Register Page Routes
app.get('/login', (req, res) => {
    if (req.user) return res.redirect('/dashboard');
    res.render('login', { title: 'Login', currentPath: req.path });
});
app.get('/register', (req, res) => {
    if (req.user) return res.redirect('/dashboard');
    res.render('register', { title: 'Register', currentPath: req.path });
});

// Import Models needed for dashboard
const Course = require('./models/Course');
const Assignment = require('./models/Assignment');
const Announcement = require('./models/Announcement');

// Protected Routes
app.get('/dashboard', protect, async (req, res) => { // Made async
    try {
        let studentDashboardData = null;
        if (req.user.role === 'student') {
            const studentId = req.user.id;
            const enrolledCourses = await Course.find({ studentsEnrolled: studentId })
                .populate('teacher', 'fullName')
                .sort({ courseName: 1 }).lean(); // .lean() for plain JS objects

            const courseIds = enrolledCourses.map(course => course._id);
            const upcomingAssignments = await Assignment.find({
                course: { $in: courseIds },
                dueDate: { $gte: new Date() }
            })
            .populate('course', 'courseCode courseName')
            .sort({ dueDate: 1 })
            .limit(5).lean();

            // Using the static method from Announcement model if available and refined
            // For now, direct query similar to studentRoutes
            const announcements = await Announcement.find({
                 $or: [
                    { audienceRoles: { $in: ['student', 'all'] }, course: { $exists: false } }, // Global for students or all
                    { course: { $in: courseIds }, audienceRoles: { $in: ['student', 'all'] } } // Course-specific for students or all
                ],
                isPublished: true,
                publishDate: { $lte: new Date() },
                $or: [ // Handle expiryDate
                    { expiryDate: { $exists: false } },
                    { expiryDate: { $gt: new Date() } }
                ]
            })
            .populate('author', 'fullName')
            .populate('course', 'courseName') // For context if it's a course announcement
            .sort({ publishDate: -1 })
            .limit(5).lean();

            studentDashboardData = { enrolledCourses, upcomingAssignments, announcements };
        }

        let teacherDashboardData = null;
        if (req.user.role === 'teacher') {
            const teacherId = req.user.id;
            const taughtCourses = await Course.find({ teacher: teacherId })
                .sort({ courseName: 1 }).lean();

            const courseIds = taughtCourses.map(c => c._id);
            const assignmentIds = (await Assignment.find({ course: { $in: courseIds } }).select('_id').lean()).map(a => a._id);

            const recentSubmissions = await Submission.find({
                assignment: { $in: assignmentIds },
                status: { $in: ['Submitted', 'Resubmitted'] } // Only show pending grading
            })
            .populate({
                path: 'assignment',
                select: 'title course',
                populate: { path: 'course', select: 'courseCode courseName' }
            })
            .populate('student', 'fullName username')
            .sort({ submittedAt: -1 })
            .limit(10).lean();

            const announcements = await Announcement.find({ // Teacher's own or global for teachers
                $or: [
                    { author: teacherId },
                    { audienceRoles: { $in: ['teacher', 'all'] }, course: { $exists: false } }
                ],
                isPublished: true,
                publishDate: { $lte: new Date() },
                $or: [ { expiryDate: { $exists: false } }, { expiryDate: { $gt: new Date() } } ]
            })
            .sort({ publishDate: -1 })
            .limit(5).lean();

            teacherDashboardData = { taughtCourses, recentSubmissions, announcements };
        }

        let adminDashboardData = null;
        if (req.user.role === 'admin') {
            const userCount = await User.countDocuments();
            const courseCount = await Course.countDocuments();
            const teacherCount = await User.countDocuments({ role: 'teacher' });
            const studentCount = await User.countDocuments({ role: 'student' });
            const recentUsers = await User.find().sort({ dateJoined: -1 }).limit(5).select('username role dateJoined').lean();

            adminDashboardData = { userCount, courseCount, teacherCount, studentCount, recentUsers };
        }

        res.render('dashboard', {
            title: 'Dashboard',
            currentPath: req.path,
            studentDashboardData,
            teacherDashboardData,
            adminDashboardData // Null if not admin
        });
    } catch (error) {
        console.error("Error fetching dashboard data:", error);
        // Pass error to the global error handler
        next(error);
    }
});

app.get('/profile', protect, async (req, res) => {
    // req.user from token might be slightly stale or minimal.
    // For a profile page, it's good to fetch the latest from DB.
    // The global middleware above already fetches a lean user object.
    // If more details are needed, fetch them here.
    // For now, res.locals.user (or req.user) should be sufficient.
    res.render('profile', { title: 'My Profile', currentPath: req.path });
});

// Example of role-based authorization
app.get('/admin-only', protect, authorize('admin'), (req, res) => {
    res.render('admin-page', { title: 'Admin Area', currentPath: req.path });
});


// LMS Routes
const lmsRoutes = require('./routes/lmsRoutes'); // Corrected filename
app.use('/lms', lmsRoutes); // Protection is handled within lmsRoutes and its sub-routes

// Admin Panel Routes
const adminRoutes = require('./routes/adminRoutes');
app.use('/admin', protect, authorize('admin'), adminRoutes);


// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
    console.error("Global Error Handler:", err.message);
    console.error(err.stack);
    const status = err.status || 500;
    const message = err.message || "An unexpected error occurred.";

    // Respond with JSON for API requests or if specified
    if (req.accepts('json') && !req.accepts('html')) { // Prioritize JSON for API-like requests
        return res.status(status).json({ error: { message } });
    }

    // Render error page for HTML requests
    // You might want a specific error.ejs page
    res.status(status).render('error', { // We need an error.ejs view
        title: `Error ${status}`,
        errorCode: status,
        errorMessage: message,
        currentPath: req.path
        // user: req.user // req.user should be available via res.locals
    });
});

// 404 Not Found Middleware
app.use((req, res, next) => {
    res.status(404).render('404', { title: 'Page Not Found', currentPath: req.path });
});


app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

module.exports = app;
