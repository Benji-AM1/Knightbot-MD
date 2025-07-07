const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');

// Import specific LMS routers
const studentLmsRoutes = require('./lms/studentRoutes');
const teacherLmsRoutes = require('./lms/teacherRoutes');
// const adminLmsRoutes = require('./lms/adminRoutes'); // To be created later


// All routes in this file will be prefixed with /lms (defined in app.js)

// Student LMS Routes (further prefixed with /student)
// All routes within studentLmsRoutes are already protected by 'protect' and 'authorize('student')'
// if specified at the top level of that file, or per route.
// For consistency, applying here too.
router.use('/student', protect, authorize('student'), studentLmsRoutes);

// Teacher LMS Routes (further prefixed with /teacher)
router.use('/teacher', protect, authorize('teacher'), teacherLmsRoutes);

// Admin LMS Routes (e.g., for managing global LMS settings, if any)
// router.use('/admin', protect, authorize('admin'), adminLmsRoutes);


// A generic LMS dashboard or landing page (if needed, before role-specific dashboards)
// router.get('/', protect, (req, res) => {
//     // This could redirect to the appropriate role-based dashboard
//     if (req.user.role === 'student') {
//         res.redirect('/lms/student/dashboard'); // Or just /dashboard if that's the student one
//     } else if (req.user.role === 'teacher') {
//         res.redirect('/lms/teacher/dashboard');
//     } else {
//         res.send('LMS Home - Role Undefined or No Specific Dashboard');
//     }
// });

module.exports = router;
