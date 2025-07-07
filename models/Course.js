const mongoose = require('mongoose');

const courseSchema = new mongoose.Schema({
    courseCode: {
        type: String,
        required: [true, 'Course code is required.'],
        unique: true,
        trim: true,
        uppercase: true
    },
    courseName: {
        type: String,
        required: [true, 'Course name is required.'],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    teacher: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        // TODO: Add validation to ensure this user has 'teacher' role
    },
    studentsEnrolled: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
        // TODO: Add validation to ensure these users have 'student' role
    }],
    syllabus: {
        type: String, // Could be a URL to a PDF or markdown content
        trim: true
    },
    credits: {
        type: Number,
        min: [0, 'Credits cannot be negative.'],
        default: 3
    },
    department: { // e.g., 'Science', 'Humanities', 'Mathematics'
        type: String,
        trim: true
    },
    semester: { // e.g., 'Fall 2024', 'Spring 2025'
        type: String,
        trim: true
    },
    isActive: { // To allow soft deletion or deactivation of courses
        type: Boolean,
        default: true
    }
}, { timestamps: true }); // Adds createdAt and updatedAt timestamps

// TODO: Add a pre-save or pre-validate hook to check if the assigned teacher user actually has the 'teacher' role.
// Similar validation for studentsEnrolled. This might require querying the User model.

// Example of a static method (can be used for custom queries)
courseSchema.statics.findActiveCourses = function() {
    return this.find({ isActive: true });
};

// Example of an instance method
courseSchema.methods.getEnrollmentCount = function() {
    return this.studentsEnrolled.length;
};

// Virtual for a brief summary
courseSchema.virtual('summary').get(function() {
    return `${this.courseCode}: ${this.courseName}`;
});

courseSchema.set('toJSON', { virtuals: true });
courseSchema.set('toObject', { virtuals: true });

const Course = mongoose.model('Course', courseSchema);
module.exports = Course;
