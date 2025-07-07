const express = require('express');
const router = express.Router();
const mongoose = require('mongoose'); // For ObjectId validation if needed

// Import Models
const Course = require('../../models/Course');
const Assignment = require('../../models/Assignment');
const Submission = require('../../models/Submission');
const Announcement = require('../../models/Announcement');
const Grade = require('../../models/Grade');
const TeacherReview = require('../../models/TeacherReview');
const User = require('../../models/User'); // For populating teacher names etc.

// --- Student Dashboard Data Route ---
// This route can be used by an AJAX call from the main /dashboard EJS view,
// or the main /dashboard route in app.js could fetch this data directly.
// For now, let's assume the main /dashboard in app.js will be enhanced.
// GET /lms/student/dashboard-data (Example - might not be directly used if /dashboard is primary)
router.get('/dashboard-data', async (req, res) => {
    try {
        const studentId = req.user.id; // Assuming req.user is populated by 'protect' middleware

        // 1. Get enrolled courses
        const enrolledCourses = await Course.find({ studentsEnrolled: studentId })
            .populate('teacher', 'firstName lastName fullName') // Populate teacher's name
            .sort({ courseName: 1 });

        // 2. Get upcoming assignments (for enrolled courses)
        const courseIds = enrolledCourses.map(course => course._id);
        const upcomingAssignments = await Assignment.find({
            course: { $in: courseIds },
            dueDate: { $gte: new Date() } // Due date is today or in the future
        })
        .populate('course', 'courseCode courseName')
        .sort({ dueDate: 1 })
        .limit(5); // Limit to 5 upcoming assignments

        // 3. Get recent announcements (for student role, and for their courses or global)
        // The Announcement model has a static method `findRelevantFor` which can be used here.
        // For simplicity, a basic query for now:
        const announcements = await Announcement.find({
            $or: [
                { audienceRoles: { $in: ['student', 'all'] } },
                { course: { $in: courseIds }, audienceRoles: { $in: ['student', 'all'] } } // Announcements for their specific courses
            ],
            isPublished: true,
            publishDate: { $lte: new Date() }
        })
        .populate('author', 'fullName')
        .populate('course', 'courseName')
        .sort({ publishDate: -1 })
        .limit(5);

        res.json({
            enrolledCourses,
            upcomingAssignments,
            announcements
        });

    } catch (error) {
        console.error('Error fetching student dashboard data:', error);
        res.status(500).json({ message: 'Error fetching dashboard data.' });
    }
});


// --- Course Materials Page ---
// GET /lms/student/courses/:courseId
router.get('/courses/:courseId', async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).render('404', { title: 'Invalid Course ID', currentPath: req.path });
        }

        const course = await Course.findOne({ _id: courseId, studentsEnrolled: studentId })
            .populate('teacher', 'fullName email profileImage teacherDetails.department');

        if (!course) {
            return res.status(404).render('404', { title: 'Course Not Found', message: 'Course not found or you are not enrolled.', currentPath: req.path });
        }

        // TODO: Fetch course materials (e.g., notes, files) related to this course
        // This requires a new 'CourseMaterial' model or similar. For now, it's a placeholder.
        const courseMaterials = [ /* { title: "Lecture 1 Notes", url: "#" } */ ];

        const assignments = await Assignment.find({ course: courseId }).sort({ dueDate: 1 });

        res.render('lms/student/course-details', {
            title: course.courseName,
            course,
            courseMaterials,
            assignments,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching course details:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


// --- Assignment View & Submission Page ---
// GET /lms/student/assignments/:assignmentId
router.get('/assignments/:assignmentId', async (req, res) => {
    try {
        const { assignmentId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
             return res.status(400).render('404', { title: 'Invalid Assignment ID', currentPath: req.path });
        }

        const assignment = await Assignment.findById(assignmentId).populate('course', 'courseName studentsEnrolled');
        if (!assignment) {
            return res.status(404).render('404', { title: 'Assignment Not Found', currentPath: req.path });
        }

        // Check if student is enrolled in the course for this assignment
        if (!assignment.course.studentsEnrolled.map(id => id.toString()).includes(studentId.toString())) {
             return res.status(403).render('unauthorized', { title: 'Access Denied', message: 'You are not enrolled in the course for this assignment.', currentPath: req.path });
        }

        const submission = await Submission.findOne({ assignment: assignmentId, student: studentId });

        res.render('lms/student/assignment-view', {
            title: `Assignment: ${assignment.title}`,
            assignment,
            submission, // Pass existing submission if any
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching assignment view:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});

// POST /lms/student/assignments/:assignmentId/submit
const multer = require('multer');
const path = require('path');

// Multer configuration for assignment submissions
const submissionStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/submissions/'); // Ensure this directory exists
    },
    filename: function (req, file, cb) {
        // studentId-assignmentId-timestamp.ext
        const studentId = req.user.id;
        const assignmentId = req.params.assignmentId;
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `${studentId}-${assignmentId}-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

const submissionUpload = multer({
    storage: submissionStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: function (req, file, cb) {
        const allowedTypes = /pdf|doc|docx|txt|zip|png|jpg|jpeg/;
        const mimetype = allowedTypes.test(file.mimetype);
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype && extname) {
            return cb(null, true);
        }
        cb('Error: File type not allowed. Allowed types: ' + allowedTypes);
    }
}).single('submissionFile'); // 'submissionFile' is the name attribute in the form input

// POST /lms/student/assignments/:assignmentId/submit
router.post('/assignments/:assignmentId/submit', (req, res) => {
    submissionUpload(req, res, async function (err) {
        const { assignmentId } = req.params;
        const studentId = req.user.id;
        const { submissionContent } = req.body; // For text submission

        if (err instanceof multer.MulterError) {
            console.error('Multer error:', err);
            req.flash('error_msg', `File upload error: ${err.message}`);
            return res.redirect(`/lms/student/assignments/${assignmentId}`);
        } else if (err) {
            console.error('Unknown upload error:', err);
            req.flash('error_msg', `File upload error: ${err.toString()}`);
            return res.redirect(`/lms/student/assignments/${assignmentId}`);
        }

        if (!req.file && !submissionContent) {
            req.flash('error_msg', 'No file uploaded and no text content provided.');
            return res.redirect(`/lms/student/assignments/${assignmentId}`);
        }

        try {
            const assignment = await Assignment.findById(assignmentId).populate('course');
            if (!assignment) {
                req.flash('error_msg', 'Assignment not found.');
                return res.redirect('/dashboard'); // Or a more relevant error page
            }
            if (!assignment.course.studentsEnrolled.map(id => id.toString()).includes(studentId.toString())) {
                req.flash('error_msg', 'You are not enrolled in the course for this assignment.');
                return res.redirect(`/lms/student/courses/${assignment.course._id}`);
            }

            const now = new Date();
            if (now > assignment.dueDate && !assignment.allowSubmissionsAfterDueDate) {
                const existingSubmissionCheck = await Submission.findOne({ assignment: assignmentId, student: studentId });
                if (!existingSubmissionCheck) {
                    req.flash('error_msg', 'Submissions are closed for this assignment.');
                    return res.redirect(`/lms/student/assignments/${assignmentId}`);
                }
            }

            let submission = await Submission.findOne({ assignment: assignmentId, student: studentId });
            let isNewSubmission = false;
            if (submission) {
                submission.submittedAt = new Date();
                if (req.file) submission.fileUrl = `/uploads/submissions/${req.file.filename}`;
                if (submissionContent) submission.content = submissionContent;
                submission.status = (now > assignment.dueDate && assignment.allowSubmissionsAfterDueDate && !submission.grade) ? 'Late' : 'Resubmitted';
                 if(now > assignment.dueDate && !assignment.allowSubmissionsAfterDueDate && submission.status !== 'Late' && !submission.grade) {
                    // If it was submitted on time, but re-submitted late AND late submissions are NOT allowed,
                    // this might be an edge case. For now, let's assume 'Resubmitted' is okay if it was initially on time.
                    // Or, we could prevent re-submission after due date if allowSubmissionsAfterDueDate is false.
                    // This logic depends on specific requirements.
                 }
            } else {
                isNewSubmission = true;
                submission = new Submission({
                    assignment: assignmentId,
                    student: studentId,
                    submittedAt: new Date(),
                    fileUrl: req.file ? `/uploads/submissions/${req.file.filename}` : undefined,
                    content: submissionContent || undefined,
                    status: (now > assignment.dueDate && assignment.allowSubmissionsAfterDueDate) ? 'Late' : 'Submitted'
                });
            }

            await submission.save();
            req.flash('success_msg', `Assignment ${isNewSubmission ? 'submitted' : 'updated'} successfully!`);
            res.redirect(`/lms/student/assignments/${assignmentId}`);

        } catch (error) {
            console.error('Error processing assignment submission:', error);
            req.flash('error_msg', 'Server error during submission. Please try again.');
            res.redirect(`/lms/student/assignments/${assignmentId}`);
        }
    });
});


// --- Academic Records Page ---
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


// --- Academic Records Page ---
// GET /lms/student/grades
router.get('/grades', async (req, res) => {
    try {
        const studentId = req.user.id;

        // Fetch final course grades
        const finalGrades = await Grade.find({ student: studentId, isFinalized: true })
            .populate('course', 'courseCode courseName credits')
            .sort({ semester: -1, 'course.courseName': 1 });

        // Fetch individual assignment submissions and their grades
        const assignmentSubmissions = await Submission.find({ student: studentId, status: 'Graded' })
            .populate({
                path: 'assignment',
                select: 'title totalMarks dueDate course',
                populate: { path: 'course', select: 'courseCode courseName' }
            })
            .sort({ 'assignment.dueDate': -1 });

        res.render('lms/student/grades', {
            title: 'My Academic Records',
            finalGrades,
            assignmentSubmissions,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching academic records:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


// --- Teacher Review Page ---
// GET /lms/student/courses/:courseId/review-teacher
router.get('/courses/:courseId/review-teacher', async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).render('404', { title: 'Invalid Course ID', currentPath: req.path });
        }

        const course = await Course.findOne({ _id: courseId, studentsEnrolled: studentId })
            .populate('teacher', 'fullName');

        if (!course) {
            return res.status(404).render('404', {title: 'Course Not Found', message: 'Course not found or you are not enrolled.', currentPath: req.path});
        }
        if (!course.teacher) {
            return res.status(404).render('error', {title: 'Teacher Not Found', message: 'Teacher for this course is not assigned or found.', currentPath: req.path});
        }

        // Check if already reviewed this teacher for this course
        const existingReview = await TeacherReview.findOne({ student: studentId, teacher: course.teacher._id, course: courseId });

        res.render('lms/student/review-teacher', {
            title: `Review Teacher: ${course.teacher.fullName} for ${course.courseName}`,
            course,
            teacher: course.teacher,
            existingReview,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching teacher review page:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});

// POST /lms/student/courses/:courseId/review-teacher
router.post('/courses/:courseId/review-teacher', async (req, res) => {
    try {
        const { courseId } = req.params;
        const studentId = req.user.id;
        const { rating, comment, isAnonymous } = req.body;

        if (!mongoose.Types.ObjectId.isValid(courseId)) {
            return res.status(400).send('Invalid Course ID'); // Or render error
        }
         if (!rating) {
            // Handle error: redirect back with message, or render form again with error
            return res.status(400).send('Rating is required.');
        }


        const course = await Course.findOne({ _id: courseId, studentsEnrolled: studentId }).populate('teacher');
        if (!course || !course.teacher) {
            return res.status(404).send('Course or teacher not found, or you are not enrolled.');
        }

        // Check if already reviewed
        let review = await TeacherReview.findOne({ student: studentId, teacher: course.teacher._id, course: courseId });

        if (review) {
            // Update existing review
            review.rating = rating;
            review.comment = comment;
            review.isAnonymous = isAnonymous === 'on' || isAnonymous === true; // Handle checkbox value
        } else {
            // Create new review
            review = new TeacherReview({
                teacher: course.teacher._id,
                student: studentId,
                course: courseId,
                rating,
                comment,
                isAnonymous: isAnonymous === 'on' || isAnonymous === true,
            });
        }
        await review.save();

        // Redirect to course page or dashboard with success message (use flash messages ideally)
        // For now, simple redirect
        res.redirect(`/lms/student/courses/${courseId}?review_success=true`);

    } catch (error)
        {
        console.error('Error submitting teacher review:', error);
        // Handle Mongoose validation errors specifically if needed
        if (error.name === 'ValidationError') {
            // Redirect back to form with errors
            // This is complex without flash messages. For now, a generic error.
             return res.status(400).render('error', { title: 'Validation Error', errorCode: 400, errorMessage: error.message, currentPath: req.path });
        }
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


module.exports = router;
