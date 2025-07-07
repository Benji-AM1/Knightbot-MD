const mongoose = require('mongoose');

// This Grade schema is intended for final course grades or semester summaries.
// Individual assignment grades are stored within the Submission model.

const gradeSchema = new mongoose.Schema({
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Student is required for a grade record.']
        // TODO: Validate student role
    },
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: [true, 'Course is required for a grade record.']
    },
    semester: { // E.g., "Fall 2023", "Spring 2024"
        type: String,
        required: [true, 'Semester is required.'],
        trim: true
    },
    finalGrade: { // Letter grade (A, B+, C) or Pass/Fail
        type: String,
        trim: true
        // Could add enum if there's a fixed set of possible grades: enum: ['A+', 'A', ..., 'F', 'P', 'NP']
    },
    overallScore: { // Numerical score (e.g., 92.5) that might determine the finalGrade
        type: Number,
        min: [0, 'Overall score cannot be negative.'],
        max: [100, 'Overall score typically does not exceed 100, but this can be adjusted.'] // Or more, depending on scale
    },
    comments: { // General comments about the student's performance in the course for that semester
        type: String,
        trim: true
    },
    recordedBy: { // Teacher or Admin who recorded/finalized this grade
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
        // TODO: Validate teacher/admin role
    },
    isFinalized: { // Indicates if the grade is officially finalized and visible to student
        type: Boolean,
        default: false
    },
    finalizedAt: {
        type: Date
    }
}, { timestamps: true }); // createdAt will be when the record is first made, updatedAt for any changes

// Ensure a unique grade record per student, per course, per semester
gradeSchema.index({ student: 1, course: 1, semester: 1 }, { unique: true });

// Pre-save hook to set finalizedAt when isFinalized is set to true
gradeSchema.pre('save', function(next) {
    if (this.isModified('isFinalized') && this.isFinalized && !this.finalizedAt) {
        this.finalizedAt = new Date();
    }
    next();
});

const Grade = mongoose.model('Grade', gradeSchema);
module.exports = Grade;
