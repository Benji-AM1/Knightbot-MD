const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const path = require('path'); // Added for path operations

// Import Models
const Course = require('../../models/Course');
const Assignment = require('../../models/Assignment');
const Submission = require('../../models/Submission');
const Announcement = require('../../models/Announcement');
const User = require('../../models/User'); // For student rosters etc.
// const CourseMaterial = require('../../models/CourseMaterial'); // To be created

// Middleware to check if the logged-in teacher is the instructor of a specific course
const isCourseTeacher = async (req, res, next) => {
    let courseIdToVerify;

    if (req.params.courseId) {
        courseIdToVerify = req.params.courseId;
    } else if (req.body.courseId) { // For form submissions that might include courseId
        courseIdToVerify = req.body.courseId;
    } else if (req.params.assignmentId) {
        const assignment = await Assignment.findById(req.params.assignmentId).select('course').lean();
        if (assignment) courseIdToVerify = assignment.course.toString();
    } else if (req.params.submissionId) {
        const submission = await Submission.findById(req.params.submissionId).populate({ path: 'assignment', select: 'course' }).lean();
        if (submission && submission.assignment) courseIdToVerify = submission.assignment.course.toString();
    }
    // Add more cases if other params imply a course context (e.g., materialId)

    if (!courseIdToVerify || !mongoose.Types.ObjectId.isValid(courseIdToVerify)) {
        console.warn('isCourseTeacher: Course ID is missing or invalid.');
        // Consider redirecting with a flash message for user-facing errors
        return res.status(400).send('Invalid or missing course identifier for authorization check.');
    }

    try {
        const course = await Course.findById(courseIdToVerify).select('teacher courseName courseCode').lean(); // Fetch a bit more for context
        if (!course) {
            return res.status(404).send('Course not found for authorization check.');
        }

        if (course.teacher.toString() !== req.user.id.toString()) {
            return res.status(403).render('unauthorized', {
                title: 'Access Denied',
                message: `You are not authorized to manage or access content for the course: ${course.courseName || courseIdToVerify}.`
            });
        }

        // Make the verified course (or at least its ID and basic info) available to subsequent route handlers
        req.verifiedCourse = course;
        next();
    } catch (error) {
        console.error("Error in isCourseTeacher middleware:", error);
        res.status(500).send("Server error during course authorization check.");
    }
};


// --- Teacher Dashboard Data Route (similar to student's, for AJAX or direct load) ---
// This will be used by the main /dashboard route in app.js
// GET /lms/teacher/dashboard-data (Example)
router.get('/dashboard-data', async (req, res) => {
    try {
        const teacherId = req.user.id;

        const taughtCourses = await Course.find({ teacher: teacherId })
            .sort({ courseName: 1 }).lean();

        const courseIds = taughtCourses.map(c => c._id);

        const recentSubmissions = await Submission.find({
            assignment: { $in: await Assignment.find({ course: { $in: courseIds } }).select('_id') },
            // status: { $in: ['Submitted', 'Resubmitted'] } // Only show pending grading
        })
        .populate({
            path: 'assignment',
            select: 'title course',
            populate: { path: 'course', select: 'courseCode courseName' }
        })
        .populate('student', 'fullName username')
        .sort({ submittedAt: -1 })
        .limit(10).lean();

        // Teacher's own announcements or important general ones
        const announcements = await Announcement.find({
            $or: [
                { author: teacherId },
                { audienceRoles: { $in: ['teacher', 'all'] }, course: { $exists: false } } // Global for teachers or all
            ],
            isPublished: true,
            publishDate: { $lte: new Date() }
        })
        .sort({ publishDate: -1 })
        .limit(5).lean();

        res.json({
            taughtCourses,
            recentSubmissions,
            announcements
        });

    } catch (error) {
        console.error('Error fetching teacher dashboard data:', error);
        res.status(500).json({ message: 'Error fetching teacher dashboard data.' });
    }
});


// --- Course Materials CRUD ---
const CourseMaterial = require('../../models/CourseMaterial'); // Import the new model
const fs = require('fs'); // For file system operations like deleting files

// Multer configuration for course material uploads
const materialStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        const courseId = req.params.courseId;
        const dir = `uploads/materials/${courseId}`;
        fs.mkdirSync(dir, { recursive: true }); // Create directory if it doesn't exist
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        // originalname-timestamp.ext
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `${uniqueSuffix}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});

const materialUpload = multer({
    storage: materialStorage,
    limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit for materials
    fileFilter: function (req, file, cb) {
        // Allow most common document/media types, can be expanded
        const allowedTypes = /pdf|doc|docx|ppt|pptx|xls|xlsx|txt|zip|png|jpg|jpeg|mp4|mov|avi|mp3|wav/;
        const mimetype = allowedTypes.test(file.mimetype);
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        if (mimetype || extname) { // Looser check, allow if either mimetype or extension matches
            return cb(null, true);
        }
        cb('Error: File type not allowed for course materials.');
    }
}).single('materialFile'); // 'materialFile' is the name attribute in the form

// GET form to upload new material (can be part of course-manage or a separate page/modal)
// For simplicity, let's assume it's linked from course-manage page to a dedicated form URL
router.get('/courses/:courseId/materials/new', isCourseTeacher, (req, res) => {
    res.render('lms/teacher/material-form', {
        title: 'Upload New Course Material',
        course: req.verifiedCourse,
        courseId: req.params.courseId,
        material: null,
        currentPath: req.path
    });
});

// POST to upload new course material
router.post('/courses/:courseId/materials', isCourseTeacher, (req, res) => {
    materialUpload(req, res, async function (err) {
        const courseId = req.params.courseId;
        if (err) {
            console.error("Material upload error:", err);
            // req.flash('error', `Material upload failed: ${err.message || err}`);
            return res.redirect(`/lms/teacher/courses/${courseId}`); // Or back to form with error
        }
        if (!req.file) {
            // req.flash('error', 'No file selected for upload.');
            return res.redirect(`/lms/teacher/courses/${courseId}/materials/new`);
        }

        try {
            const { title, description } = req.body;
            if (!title) {
                 // req.flash('error', 'Material title is required.');
                 // fs.unlinkSync(req.file.path); // Delete uploaded file if validation fails
                 return res.redirect(`/lms/teacher/courses/${courseId}/materials/new`); // Or render form with error
            }

            const newMaterial = new CourseMaterial({
                course: courseId,
                title,
                description,
                fileUrl: `/uploads/materials/${courseId}/${req.file.filename}`,
                fileName: req.file.originalname,
                fileType: req.file.mimetype,
                fileSize: req.file.size,
                uploadedBy: req.user.id
            });
            await newMaterial.save();
            // req.flash('success', 'Material uploaded successfully!');
            res.redirect(`/lms/teacher/courses/${courseId}`);
        } catch (error) {
            console.error("Error saving material:", error);
            fs.unlink(req.file.path, (unlinkErr) => { // Attempt to delete orphaned file
                if (unlinkErr) console.error("Error deleting orphaned upload:", unlinkErr);
            });
            // req.flash('error', 'Failed to save material details.');
            res.redirect(`/lms/teacher/courses/${courseId}`);
        }
    });
});

// GET form to edit material (less common, usually delete and re-upload, but good to have)
router.get('/materials/:materialId/edit', async (req, res) => { // isCourseTeacher needs to be adapted or applied carefully
    try {
        const material = await CourseMaterial.findById(req.params.materialId).populate('course').lean();
        if (!material || material.course.teacher.toString() !== req.user.id.toString()) {
            // req.flash('error', 'Material not found or not authorized.');
            return res.redirect('/lms/teacher/dashboard'); // Or appropriate course page
        }
        // Need to ensure isCourseTeacher logic runs or is replicated here for material.course._id
        req.params.courseId = material.course._id.toString(); // Make courseId available for isCourseTeacher if it's used before this
        // await new Promise(resolve => isCourseTeacher(req, res, resolve)); // Hacky way to run middleware
        // Better: ensure courseId is part of the route like /courses/:courseId/materials/:materialId/edit

        res.render('lms/teacher/material-form', {
            title: 'Edit Course Material',
            course: material.course,
            courseId: material.course._id.toString(),
            material,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching material for edit:", error);
        res.redirect('/lms/teacher/dashboard');
    }
});


// POST to update material details (not file replacement, that's harder)
router.post('/materials/:materialId', async (req, res) => { // isCourseTeacher needed
    try {
        const { title, description } = req.body;
        const material = await CourseMaterial.findById(req.params.materialId).populate('course');

        if (!material || material.course.teacher.toString() !== req.user.id.toString()) {
            // req.flash('error', 'Material not found or not authorized.');
            return res.redirect(`/lms/teacher/courses/${material.course._id || ''}`);
        }

        material.title = title;
        material.description = description;
        await material.save();
        // req.flash('success', 'Material details updated.');
        res.redirect(`/lms/teacher/courses/${material.course._id}`);
    } catch (error) {
        console.error("Error updating material:", error);
        res.redirect(`/lms/teacher/courses/${req.body.courseId || ''}`); // Fallback redirect
    }
});


// POST to delete course material
router.post('/materials/:materialId/delete', async (req, res) => { // isCourseTeacher needed
    try {
        const material = await CourseMaterial.findById(req.params.materialId).populate('course');
        if (!material || material.course.teacher.toString() !== req.user.id.toString()) {
            // req.flash('error', 'Material not found or not authorized to delete.');
            return res.redirect(`/lms/teacher/courses/${material.course._id || ''}`);
        }

        const filePath = path.join(__dirname, '../../', material.fileUrl); // Construct absolute path

        await material.remove(); // Remove from DB
        fs.unlink(filePath, (err) => { // Delete file from filesystem
            if (err) {
                console.error("Error deleting material file from filesystem:", err, "Path:", filePath);
                // req.flash('warning', 'Material deleted from DB, but file system cleanup failed.');
            } else {
                // req.flash('success', 'Material deleted successfully.');
            }
            res.redirect(`/lms/teacher/courses/${material.course._id}`);
        });
    } catch (error) {
        console.error("Error deleting material:", error);
        // req.flash('error', 'Failed to delete material.');
        res.redirect(`/lms/teacher/dashboard`); // Fallback
    }
});


// --- Course Management ---
// GET /lms/teacher/courses - List courses taught by the teacher
router.get('/courses', async (req, res) => {
    try {
        const courses = await Course.find({ teacher: req.user.id }).sort({ courseCode: 1 }).lean();
        res.render('lms/teacher/courses-list', {
            title: 'My Courses',
            courses,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching teacher courses:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});

// GET /lms/teacher/courses/:courseId - Manage a specific course
// This route will be the hub for managing assignments, materials, and students for a course
router.get('/courses/:courseId', isCourseTeacher, async (req, res) => {
    try {
        const course = await Course.findById(req.params.courseId)
            .populate('studentsEnrolled', 'firstName lastName username email studentDetails.studentId')
            .lean();

        if (!course) { // Double check after isCourseTeacher (though it should catch it)
            return res.status(404).render('404', {title: 'Course Not Found'});
        }

        const assignments = await Assignment.find({ course: req.params.courseId }).sort({ dueDate: 1 }).lean();
        // const courseMaterials = await CourseMaterial.find({ course: req.params.courseId }).sort({ uploadedAt: -1 }).lean(); // TODO

        res.render('lms/teacher/course-manage', {
            title: `Manage: ${course.courseName}`,
            course,
            students: course.studentsEnrolled,
            assignments,
            // courseMaterials, // TODO
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching course management page:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


// --- Assignment CRUD ---
// GET form to create a new assignment for a course
router.get('/courses/:courseId/assignments/new', isCourseTeacher, async (req, res) => {
    res.render('lms/teacher/assignment-form', {
        title: 'Create New Assignment',
        course: req.verifiedCourse,
        courseId: req.params.courseId,
        assignment: null,
        currentPath: req.path,
        csrfToken: req.csrfToken && req.csrfToken() // If CSRF protection is added later
    });
});

// POST to create a new assignment
router.post('/courses/:courseId/assignments', isCourseTeacher, async (req, res) => {
    try {
        const { title, description, dueDate, totalMarks, allowSubmissionsAfterDueDate } = req.body;
        const courseId = req.params.courseId;

        // TODO: Add validation for inputs

        const newAssignment = new Assignment({
            course: courseId,
            title,
            description,
            dueDate,
            totalMarks: Number(totalMarks) || 100,
            allowSubmissionsAfterDueDate: allowSubmissionsAfterDueDate === 'on' || allowSubmissionsAfterDueDate === true
            // fileUrl could be added later if teachers upload assignment files directly
        });
        await newAssignment.save();
        // req.flash('success', 'Assignment created successfully!');
        res.redirect(`/lms/teacher/courses/${courseId}`);
    } catch (error) {
        console.error("Error creating assignment:", error);
        // req.flash('error', 'Failed to create assignment.');
        // Render form again with errors and old input
        res.status(500).render('lms/teacher/assignment-form', {
            title: 'Create New Assignment',
            courseId: req.params.courseId,
            assignment: req.body, // Pass back submitted data
            error: error.message, // Basic error display
            currentPath: req.path
        });
    }
});

// GET form to edit an existing assignment
router.get('/courses/:courseId/assignments/:assignmentId/edit', isCourseTeacher, async (req, res) => {
    try {
        const assignment = await Assignment.findById(req.params.assignmentId).lean();
        if (!assignment || assignment.course.toString() !== req.params.courseId) {
            // req.flash('error', 'Assignment not found or does not belong to this course.');
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
        }
        res.render('lms/teacher/assignment-form', {
            title: 'Edit Assignment',
            courseId: req.params.courseId,
            assignment,
            currentPath: req.path,
            csrfToken: req.csrfToken && req.csrfToken()
        });
    } catch (error) {
        console.error("Error fetching assignment for edit:", error);
        // req.flash('error', 'Failed to load assignment.');
        res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
    }
});

// POST to update an existing assignment
router.post('/courses/:courseId/assignments/:assignmentId', isCourseTeacher, async (req, res) => {
    try {
        const { title, description, dueDate, totalMarks, allowSubmissionsAfterDueDate } = req.body;
        const assignment = await Assignment.findById(req.params.assignmentId);

        if (!assignment || assignment.course.toString() !== req.params.courseId) {
            // req.flash('error', 'Assignment not found or cannot be updated.');
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
        }

        assignment.title = title;
        assignment.description = description;
        assignment.dueDate = dueDate;
        assignment.totalMarks = Number(totalMarks) || 100;
        assignment.allowSubmissionsAfterDueDate = allowSubmissionsAfterDueDate === 'on' || allowSubmissionsAfterDueDate === true;

        await assignment.save();
        // req.flash('success', 'Assignment updated successfully!');
        res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
    } catch (error) {
        console.error("Error updating assignment:", error);
        // req.flash('error', 'Failed to update assignment.');
        // Render form again with errors
        const currentAssignmentData = await Assignment.findById(req.params.assignmentId).lean();
        res.status(500).render('lms/teacher/assignment-form', {
            title: 'Edit Assignment',
            courseId: req.params.courseId,
            assignment: { ...currentAssignmentData, ...req.body }, // Merge with submitted data for repopulation
            error: error.message,
            currentPath: req.path
        });
    }
});

// POST to delete an assignment
router.post('/courses/:courseId/assignments/:assignmentId/delete', isCourseTeacher, async (req, res) => {
    try {
        const assignment = await Assignment.findOne({ _id: req.params.assignmentId, course: req.params.courseId });
        if (!assignment) {
            // req.flash('error', 'Assignment not found or cannot be deleted.');
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
        }
        // Consider implications: what about existing submissions?
        // For now, simple deletion. Production might require soft delete or archiving.
        await Submission.deleteMany({ assignment: assignment._id }); // Delete associated submissions
        await assignment.remove();
        // req.flash('success', 'Assignment and its submissions deleted successfully.');
        res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
    } catch (error) {
        console.error("Error deleting assignment:", error);
        // req.flash('error', 'Failed to delete assignment.');
        res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
    }
});


// --- Course Materials CRUD ---
const CourseMaterial = require('../../models/CourseMaterial'); // Import the new model
const fs = require('fs'); // For file system operations like deleting files

// Multer configuration for course material uploads
const materialStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        const courseId = req.params.courseId; // Assumes courseId is in route params
        const dir = `uploads/materials/${courseId}`;
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: function (req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `${uniqueSuffix}-${file.originalname.replace(/\s+/g, '_')}`);
    }
});

const materialUpload = multer({
    storage: materialStorage,
    limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
    fileFilter: function (req, file, cb) {
        const allowedTypes = /pdf|doc|docx|ppt|pptx|xls|xlsx|txt|zip|png|jpg|jpeg|mp4|mov|avi|mp3|wav/i; // Case insensitive
        const mimetype = allowedTypes.test(file.mimetype);
        const extname = allowedTypes.test(path.extname(file.originalname));
        if (mimetype || extname) {
            return cb(null, true);
        }
        cb('Error: File type not allowed for course materials. Allowed: ' + allowedTypes.toString());
    }
}).single('materialFile');

// GET form to upload new material
router.get('/courses/:courseId/materials/new', isCourseTeacher, (req, res) => {
    res.render('lms/teacher/material-form', {
        title: 'Upload New Course Material',
        course: req.verifiedCourse,
        courseId: req.params.courseId,
        material: null,
        currentPath: req.path
    });
});

// POST to upload new course material
router.post('/courses/:courseId/materials', isCourseTeacher, (req, res) => {
    materialUpload(req, res, async function (err) {
        const courseId = req.params.courseId;
        if (err) {
            console.error("Material upload error:", err);
            // Ideally use flash messages: req.flash('error', `Material upload failed: ${err.message || err}`);
            return res.redirect(`/lms/teacher/courses/${courseId}/materials/new?error=${encodeURIComponent(err.message || err)}`);
        }
        if (!req.file) {
            return res.redirect(`/lms/teacher/courses/${courseId}/materials/new?error=${encodeURIComponent('No file selected.')}`);
        }

        try {
            const { title, description } = req.body;
            if (!title) {
                 fs.unlinkSync(req.file.path); // Delete uploaded file if validation fails
                 return res.redirect(`/lms/teacher/courses/${courseId}/materials/new?error=${encodeURIComponent('Material title is required.')}&title=${title}&description=${description}`);
            }

            const newMaterial = new CourseMaterial({
                course: courseId,
                title,
                description,
                fileUrl: `/uploads/materials/${courseId}/${req.file.filename}`,
                fileName: req.file.originalname,
                fileType: req.file.mimetype,
                fileSize: req.file.size,
                uploadedBy: req.user.id
            });
            await newMaterial.save();
            res.redirect(`/lms/teacher/courses/${courseId}`);
        } catch (error) {
            console.error("Error saving material:", error);
            fs.unlink(req.file.path, (unlinkErr) => {
                if (unlinkErr) console.error("Error deleting orphaned upload:", unlinkErr);
            });
            res.redirect(`/lms/teacher/courses/${courseId}?error=${encodeURIComponent('Failed to save material details.')}`);
        }
    });
});

// GET form to edit material details
// Note: File replacement is handled by delete + new upload for simplicity.
router.get('/courses/:courseId/materials/:materialId/edit', isCourseTeacher, async (req, res) => {
    try {
        const material = await CourseMaterial.findById(req.params.materialId).lean();
        if (!material || material.course.toString() !== req.params.courseId) {
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}?error=Material not found`);
        }
        res.render('lms/teacher/material-form', {
            title: 'Edit Course Material Details',
            course: req.verifiedCourse, // from isCourseTeacher
            courseId: req.params.courseId,
            material,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching material for edit:", error);
        res.redirect(`/lms/teacher/courses/${req.params.courseId}?error=Error loading material`);
    }
});

// POST to update material details
router.post('/courses/:courseId/materials/:materialId', isCourseTeacher, async (req, res) => {
    try {
        const { title, description } = req.body;
        const material = await CourseMaterial.findById(req.params.materialId);

        if (!material || material.course.toString() !== req.params.courseId) {
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}?error=Material not found`);
        }

        material.title = title;
        material.description = description;
        await material.save();
        res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
    } catch (error) {
        console.error("Error updating material:", error);
        const currentMaterial = await CourseMaterial.findById(req.params.materialId).lean(); // For repopulating form
        res.render('lms/teacher/material-form', {
            title: 'Edit Course Material Details',
            course: req.verifiedCourse,
            courseId: req.params.courseId,
            material: {...currentMaterial, ...req.body}, // Repopulate with attempted changes
            error: `Failed to update: ${error.message}`,
            currentPath: req.path
        });
    }
});

// POST to delete course material
router.post('/courses/:courseId/materials/:materialId/delete', isCourseTeacher, async (req, res) => {
    try {
        const material = await CourseMaterial.findOne({ _id: req.params.materialId, course: req.params.courseId });
        if (!material) {
            return res.redirect(`/lms/teacher/courses/${req.params.courseId}?error=Material not found`);
        }

        const filePath = path.join(__dirname, '../../', material.fileUrl); // Corrected path construction

        await material.remove();
        fs.unlink(filePath, (err) => {
            if (err) {
                console.error("Error deleting material file from filesystem:", err, "Path:", filePath);
            }
            res.redirect(`/lms/teacher/courses/${req.params.courseId}`);
        });
    } catch (error) {
        console.error("Error deleting material:", error);
        res.redirect(`/lms/teacher/courses/${req.params.courseId}?error=Failed to delete material`);
    }
});


// --- Announcements CRUD ---
// GET all announcements by the current teacher
router.get('/announcements', async (req, res) => {
    try {
        const announcements = await Announcement.find({ author: req.user.id })
            .populate('course', 'courseCode courseName')
            .sort({ createdAt: -1 })
            .lean();
        res.render('lms/teacher/announcements-list', {
            title: 'My Announcements',
            announcements,
            currentPath: req.path
        });
    } catch (error) {
        console.error("Error fetching announcements:", error);
        // req.flash('error', 'Failed to load announcements.');
        res.redirect('/lms/teacher/dashboard'); // Or render an error page
    }
});

// GET form to create a new announcement
router.get('/announcements/new', async (req, res) => {
    try {
        // Optionally fetch courses to allow associating announcement with a course
        const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
        res.render('lms/teacher/announcement-form', {
            title: 'Create New Announcement',
            announcement: null,
            courses, // Pass courses for the dropdown
            courseId: req.query.courseId, // Pre-select course if coming from course manage page
            currentPath: req.path,
            csrfToken: req.csrfToken && req.csrfToken()
        });
    } catch (error) {
        console.error("Error loading new announcement form:", error);
        res.redirect('/lms/teacher/announcements');
    }
});

// POST to create a new announcement
router.post('/announcements', async (req, res) => {
    try {
        const { title, content, course: courseId, audienceRoles, isPublished, publishDate, expiryDate } = req.body;

        // Basic validation
        if (!title || !content) {
            // req.flash('error', 'Title and content are required.');
            // Re-render form with old values and error
            const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
            return res.status(400).render('lms/teacher/announcement-form', {
                title: 'Create New Announcement',
                announcement: req.body, // Repopulate form
                courses,
                error: 'Title and content are required.',
                currentPath: req.path,
                csrfToken: req.csrfToken && req.csrfToken()
            });
        }

        const newAnnouncement = new Announcement({
            title,
            content,
            author: req.user.id,
            course: courseId || null, // Allow null if not course-specific
            audienceRoles: audienceRoles ? (Array.isArray(audienceRoles) ? audienceRoles : [audienceRoles]) : ['student'], // Default to student
            isPublished: isPublished === 'on',
            publishDate: publishDate || Date.now(),
            expiryDate: expiryDate || null
        });
        await newAnnouncement.save();
        // req.flash('success', 'Announcement created successfully!');
        res.redirect('/lms/teacher/announcements');
    } catch (error) {
        console.error("Error creating announcement:", error);
        // req.flash('error', 'Failed to create announcement.');
        const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
        res.status(500).render('lms/teacher/announcement-form', {
            title: 'Create New Announcement',
            announcement: req.body,
            courses,
            error: error.message,
            currentPath: req.path,
            csrfToken: req.csrfToken && req.csrfToken()
        });
    }
});

// GET form to edit an announcement
router.get('/announcements/:announcementId/edit', async (req, res) => {
    try {
        const announcement = await Announcement.findOne({ _id: req.params.announcementId, author: req.user.id }).lean();
        if (!announcement) {
            // req.flash('error', 'Announcement not found or you are not authorized to edit it.');
            return res.redirect('/lms/teacher/announcements');
        }
        const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
        res.render('lms/teacher/announcement-form', {
            title: 'Edit Announcement',
            announcement,
            courses,
            courseId: announcement.course ? announcement.course.toString() : null,
            currentPath: req.path,
            csrfToken: req.csrfToken && req.csrfToken()
        });
    } catch (error) {
        console.error("Error fetching announcement for edit:", error);
        // req.flash('error', 'Failed to load announcement for editing.');
        res.redirect('/lms/teacher/announcements');
    }
});

// POST to update an announcement
router.post('/announcements/:announcementId', async (req, res) => {
    try {
        const { title, content, course: courseId, audienceRoles, isPublished, publishDate, expiryDate } = req.body;
        const announcement = await Announcement.findOne({ _id: req.params.announcementId, author: req.user.id });

        if (!announcement) {
            // req.flash('error', 'Announcement not found or not authorized.');
            return res.redirect('/lms/teacher/announcements');
        }

        // Basic validation
        if (!title || !content) {
             // req.flash('error', 'Title and content are required.');
            const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
            return res.status(400).render('lms/teacher/announcement-form', {
                title: 'Edit Announcement',
                announcement: { ...announcement.toObject(), ...req.body }, // Preserve original and merge changes
                courses,
                error: 'Title and content are required.',
                currentPath: req.path,
                csrfToken: req.csrfToken && req.csrfToken()
            });
        }

        announcement.title = title;
        announcement.content = content;
        announcement.course = courseId || null;
        announcement.audienceRoles = audienceRoles ? (Array.isArray(audienceRoles) ? audienceRoles : [audienceRoles]) : ['student'];
        announcement.isPublished = isPublished === 'on';
        announcement.publishDate = publishDate || Date.now();
        announcement.expiryDate = expiryDate || null;

        await announcement.save();
        // req.flash('success', 'Announcement updated successfully!');
        res.redirect('/lms/teacher/announcements');
    } catch (error) {
        console.error("Error updating announcement:", error);
        // req.flash('error', 'Failed to update announcement.');
        const courses = await Course.find({ teacher: req.user.id }).select('courseCode courseName').lean();
        const currentAnnouncementData = await Announcement.findById(req.params.announcementId).lean();
        res.status(500).render('lms/teacher/announcement-form', {
            title: 'Edit Announcement',
            announcement: { ...currentAnnouncementData, ...req.body },
            courses,
            error: error.message,
            currentPath: req.path,
            csrfToken: req.csrfToken && req.csrfToken()
        });
    }
});

// POST to delete an announcement
router.post('/announcements/:announcementId/delete', async (req, res) => {
    try {
        const announcement = await Announcement.findOneAndDelete({ _id: req.params.announcementId, author: req.user.id });
        if (!announcement) {
            // req.flash('error', 'Announcement not found or not authorized to delete.');
            return res.redirect('/lms/teacher/announcements');
        }
        // req.flash('success', 'Announcement deleted successfully.');
        res.redirect('/lms/teacher/announcements');
    } catch (error) {
        console.error("Error deleting announcement:", error);
        // req.flash('error', 'Failed to delete announcement.');
        res.redirect('/lms/teacher/announcements');
    }
});


// --- View Submissions & Grading ---
// GET /lms/teacher/assignments/:assignmentId/submissions
router.get('/assignments/:assignmentId/submissions', async (req, res) => {
    // TODO: Refine isCourseTeacher middleware to work with assignmentId if courseId not directly in URL.
    // For now, assuming direct check or that this route is called from a context where course ownership is verified.
    try {
        const assignment = await Assignment.findById(req.params.assignmentId)
            .populate('course', 'courseName teacher _id') // Added _id for course link
            .lean();

        if (!assignment) return res.status(404).render('404', {title: 'Assignment not found'});
        if (assignment.course.teacher.toString() !== req.user.id.toString()) {
            return res.status(403).render('unauthorized', {title: 'Access Denied', message: 'You are not the teacher for this assignment\'s course.'});
        }

        const submissions = await Submission.find({ assignment: req.params.assignmentId })
            .populate('student', 'fullName username studentDetails.studentId')
            .sort({ submittedAt: 1 })
            .lean();

        res.render('lms/teacher/assignment-submissions', {
            title: `Submissions for: ${assignment.title}`,
            assignment,
            submissions,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching submissions for assignment:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});


// GET /lms/teacher/submissions/:submissionId - View a specific submission for grading
router.get('/submissions/:submissionId', async (req, res) => {
    // TODO: Add isCourseTeacher middleware variant for submissionId
    try {
        const submission = await Submission.findById(req.params.submissionId)
            .populate('student', 'fullName username email')
            .populate({
                path: 'assignment',
                select: 'title totalMarks course',
                populate: { path: 'course', select: 'teacher' }
            })
            .lean();

        if (!submission) return res.status(404).render('404', {title: 'Submission not found'});
        if (submission.assignment.course.teacher.toString() !== req.user.id.toString()) {
            return res.status(403).render('unauthorized', {title: 'Access Denied', message: 'You are not authorized to view this submission.'});
        }

        res.render('lms/teacher/submission-view', {
            title: `Grade Submission: ${submission.student.fullName} - ${submission.assignment.title}`,
            submission,
            currentPath: req.path
        });
    } catch (error) {
        console.error('Error fetching submission for grading:', error);
        res.status(500).render('error', { title: 'Server Error', errorCode: 500, errorMessage: error.message, currentPath: req.path });
    }
});

// POST /lms/teacher/submissions/:submissionId/grade
router.post('/submissions/:submissionId/grade', async (req, res) => {
    // TODO: Add isCourseTeacher middleware variant for submissionId
    try {
        const { grade, teacherFeedback } = req.body;
        const submissionId = req.params.submissionId;

        const submission = await Submission.findById(submissionId)
            .populate({ path: 'assignment', select: 'course', populate: {path: 'course', select: 'teacher'}});

        if (!submission) return res.status(404).send('Submission not found');
        if (submission.assignment.course.teacher.toString() !== req.user.id.toString()) {
             return res.status(403).send('Unauthorized to grade this submission');
        }

        submission.grade = parseFloat(grade);
        submission.teacherFeedback = teacherFeedback;
        // The pre-save hook in Submission model should set status to 'Graded' and gradedAt
        await submission.save();

        // Redirect back to the list of submissions for that assignment
        res.redirect(`/lms/teacher/assignments/${submission.assignment._id}/submissions?graded=true`);
    } catch (error) {
        console.error('Error saving grade:', error);
        // Consider flash messages for errors
        res.status(500).send('Error saving grade.');
    }
});


// TODO: Announcements Management (CRUD)

module.exports = router;
