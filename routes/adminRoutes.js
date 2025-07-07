const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');

// Import Models
const User = require('../models/User');
const Course = require('../models/Course');
const Grade = require('../models/Grade');
const Announcement = require('../models/Announcement'); // For potential site-wide announcements by admin

// --- Admin Dashboard Data ---
// This data will be fetched by the main /dashboard route in app.js
router.get('/dashboard-data', async (req, res) => {
    try {
        const userCount = await User.countDocuments();
        const courseCount = await Course.countDocuments();
        const teacherCount = await User.countDocuments({ role: 'teacher' });
        const studentCount = await User.countDocuments({ role: 'student' });

        // Recent activity (example: new user registrations)
        const recentUsers = await User.find().sort({ dateJoined: -1 }).limit(5).lean();

        res.json({
            userCount,
            courseCount,
            teacherCount,
            studentCount,
            recentUsers
        });
    } catch (error) {
        console.error('Error fetching admin dashboard data:', error);
        res.status(500).json({ message: 'Failed to fetch admin dashboard data' });
    }
});


// --- User Management ---
// GET all users
router.get('/users', async (req, res) => {
    try {
        const users = await User.find().sort({ lastName: 1, firstName: 1 }).lean();
        res.render('admin/users-list', {
            title: 'Manage Users',
            users,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching users for admin:", error);
        res.status(500).render('error', { title: 'Server Error', errorCode:500, errorMessage: 'Failed to load users.' });
    }
});

// GET form to create a new user
router.get('/users/new', (req, res) => {
    res.render('admin/user-form', {
        title: 'Create New User',
        userToEdit: null, // For a new user
        currentPath: req.path
    });
});

// POST to create a new user
router.post('/users', async (req, res) => {
    const { username, email, password, role, firstName, lastName, isActive,
            studentId, currentGradeLevel, employeeId, department } = req.body;
    try {
        // Basic validation
        if (!username || !email || !password || !role) {
            return res.status(400).render('admin/user-form', {
                title: 'Create New User', userToEdit: req.body, error: 'Required fields are missing.'
            });
        }
        let existingUser = await User.findOne({ $or: [{ email }, { username }] });
        if (existingUser) {
            return res.status(400).render('admin/user-form', {
                title: 'Create New User', userToEdit: req.body, error: 'Username or email already exists.'
            });
        }

        const newUserFields = {
            username, email, password, role, firstName, lastName,
            isActive: isActive === 'on'
        };
        if (role === 'student') {
            newUserFields.studentDetails = { studentId, currentGradeLevel };
        } else if (role === 'teacher') {
            newUserFields.teacherDetails = { employeeId, department };
        }

        const user = new User(newUserFields);
        await user.save();
        // req.flash('success', 'User created successfully');
        res.redirect('/admin/users');
    } catch (error) {
        console.error("Error creating user by admin:", error);
        res.status(500).render('admin/user-form', {
            title: 'Create New User', userToEdit: req.body, error: `Failed to create user: ${error.message}`
        });
    }
});

// GET form to edit a user
router.get('/users/:userId/edit', async (req, res) => {
    try {
        const userToEdit = await User.findById(req.params.userId).lean();
        if (!userToEdit) {
            // req.flash('error', 'User not found');
            return res.redirect('/admin/users');
        }
        res.render('admin/user-form', {
            title: 'Edit User',
            userToEdit,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching user for edit by admin:", error);
        res.redirect('/admin/users');
    }
});

// POST to update a user
router.post('/users/:userId', async (req, res) => {
    const { userId } = req.params;
    const { username, email, role, firstName, lastName, isActive,
            studentId, currentGradeLevel, employeeId, department, newPassword } = req.body;
    try {
        const user = await User.findById(userId);
        if (!user) {
            // req.flash('error', 'User not found');
            return res.redirect('/admin/users');
        }

        // Check for username/email conflicts if changed
        if (email !== user.email) {
            const existingUser = await User.findOne({ email: email });
            if (existingUser && existingUser._id.toString() !== userId) {
                 return res.status(400).render('admin/user-form', { title: 'Edit User', userToEdit: {...user.toObject(), ...req.body}, error: 'Email already in use by another account.' });
            }
        }
         if (username !== user.username) {
            const existingUser = await User.findOne({ username: username });
            if (existingUser && existingUser._id.toString() !== userId) {
                 return res.status(400).render('admin/user-form', { title: 'Edit User', userToEdit: {...user.toObject(), ...req.body}, error: 'Username already in use by another account.' });
            }
        }

        user.username = username;
        user.email = email;
        user.role = role;
        user.firstName = firstName;
        user.lastName = lastName;
        user.isActive = isActive === 'on';

        if (role === 'student') {
            user.studentDetails = { studentId, currentGradeLevel };
            user.teacherDetails = undefined; // Clear other role details
        } else if (role === 'teacher') {
            user.teacherDetails = { employeeId, department };
            user.studentDetails = undefined; // Clear other role details
        } else { // Admin or other roles
            user.studentDetails = undefined;
            user.teacherDetails = undefined;
        }

        if (newPassword) { // Admin wants to change password
            user.password = newPassword; // Hashing will occur via pre-save hook
        }

        await user.save();
        // req.flash('success', 'User updated successfully');
        res.redirect('/admin/users');
    } catch (error) {
        console.error("Error updating user by admin:", error);
        const userToReEdit = await User.findById(userId).lean(); // Get fresh data
        res.status(500).render('admin/user-form', {
            title: 'Edit User',
            userToEdit: {...userToReEdit, ...req.body}, // Repopulate with attempted changes
            error: `Failed to update user: ${error.message}`
        });
    }
});

// POST to delete a user (soft delete preferred, but hard delete for now)
router.post('/users/:userId/delete', async (req, res) => {
    try {
        const user = await User.findById(req.params.userId);
        if (!user) {
            // req.flash('error', 'User not found');
            return res.redirect('/admin/users');
        }
        // TODO: Consider implications - what happens to courses taught, submissions, grades by this user?
        // For now, direct deletion.
        await user.remove();
        // req.flash('success', 'User deleted successfully');
        res.redirect('/admin/users');
    } catch (error) {
        console.error("Error deleting user by admin:", error);
        // req.flash('error', 'Failed to delete user');
        res.redirect('/admin/users');
    }
});


// --- Course Management ---
// (To be implemented: List, Create, Edit, Delete Courses, Assign Teachers)
router.get('/courses', async (req, res) => {
    try {
        const courses = await Course.find().populate('teacher', 'firstName lastName username').sort({ courseCode: 1 }).lean();
        res.render('admin/courses-list', {
            title: 'Manage Courses',
            courses,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching courses for admin:", error);
        res.status(500).render('error', { title: 'Server Error', errorCode:500, errorMessage: 'Failed to load courses.' });
    }
});

// GET form to create a new course
router.get('/courses/new', async (req, res) => {
    try {
        const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
        res.render('admin/course-form', {
            title: 'Create New Course',
            courseToEdit: null,
            teachers,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error loading new course form for admin:", error);
        res.redirect('/admin/courses');
    }
});

// POST to create a new course
router.post('/courses', async (req, res) => {
    const { courseCode, courseName, description, teacher: teacherId, credits, semester } = req.body;
    try {
        // Basic validation
        if (!courseCode || !courseName || !teacherId) {
            const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
            return res.status(400).render('admin/course-form', {
                title: 'Create New Course', courseToEdit: req.body, teachers, error: 'Course Code, Name, and Teacher are required.'
            });
        }
        let existingCourse = await Course.findOne({ courseCode });
        if (existingCourse) {
            const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
            return res.status(400).render('admin/course-form', {
                title: 'Create New Course', courseToEdit: req.body, teachers, error: 'Course code already exists.'
            });
        }

        const newCourse = new Course({
            courseCode, courseName, description,
            teacher: teacherId,
            credits: Number(credits) || 3,
            semester
        });
        await newCourse.save();
        res.redirect('/admin/courses');
    } catch (error) {
        console.error("Error creating course by admin:", error);
        const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
        res.status(500).render('admin/course-form', {
            title: 'Create New Course', courseToEdit: req.body, teachers, error: `Failed to create course: ${error.message}`
        });
    }
});

// GET form to edit a course
router.get('/courses/:courseId/edit', async (req, res) => {
    try {
        const courseToEdit = await Course.findById(req.params.courseId).lean();
        if (!courseToEdit) {
            return res.redirect('/admin/courses');
        }
        const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
        res.render('admin/course-form', {
            title: 'Edit Course',
            courseToEdit,
            teachers,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching course for edit by admin:", error);
        res.redirect('/admin/courses');
    }
});

// POST to update a course
router.post('/courses/:courseId', async (req, res) => {
    const { courseId } = req.params;
    const { courseCode, courseName, description, teacher: teacherId, credits, semester, studentsEnrolled } = req.body;
    try {
        const course = await Course.findById(courseId);
        if (!course) {
            return res.redirect('/admin/courses');
        }

        if (courseCode !== course.courseCode) {
            const existingCourse = await Course.findOne({ courseCode: courseCode });
            if (existingCourse && existingCourse._id.toString() !== courseId) {
                const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
                return res.status(400).render('admin/course-form', { title: 'Edit Course', courseToEdit: {...course.toObject(), ...req.body}, teachers, error: 'Course code already in use.' });
            }
        }

        course.courseCode = courseCode;
        course.courseName = courseName;
        course.description = description;
        course.teacher = teacherId;
        course.credits = Number(credits) || 3;
        course.semester = semester;
        // Admin can also manage student enrollments directly if needed (more complex UI for this)
        // For now, studentsEnrolled might be passed as a list of IDs, or handled separately.
        // If studentsEnrolled is an array of IDs from the form:
        if (studentsEnrolled && Array.isArray(studentsEnrolled)) {
            course.studentsEnrolled = studentsEnrolled.filter(id => mongoose.Types.ObjectId.isValid(id));
        } else if (studentsEnrolled === undefined) { // If field not sent, means clear enrollments
            // course.studentsEnrolled = []; // Or handle this based on form design
        }


        await course.save();
        res.redirect('/admin/courses');
    } catch (error) {
        console.error("Error updating course by admin:", error);
        const teachers = await User.find({ role: 'teacher' }).select('firstName lastName username').lean();
        const courseToReEdit = await Course.findById(courseId).lean();
        res.status(500).render('admin/course-form', {
            title: 'Edit Course',
            courseToEdit: {...courseToReEdit, ...req.body},
            teachers,
            error: `Failed to update course: ${error.message}`
        });
    }
});

// POST to delete a course
router.post('/courses/:courseId/delete', async (req, res) => {
    try {
        const course = await Course.findById(req.params.courseId);
        if (!course) {
            return res.redirect('/admin/courses');
        }
        // Implications: Assignments, Submissions, Grades, Materials for this course?
        // For now, direct deletion. Production: soft delete or archive.
        // await Assignment.deleteMany({ course: course._id }); // Cascade delete
        await course.remove();
        res.redirect('/admin/courses');
    } catch (error) {
        console.error("Error deleting course by admin:", error);
        res.redirect('/admin/courses');
    }
});

// --- Academic Records Management ---
// (Placeholder for now)
router.get('/grades', (req, res) => {
    res.send('Admin Academic Records Management - Placeholder');
});


module.exports = router;
