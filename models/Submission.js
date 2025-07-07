const mongoose = require('mongoose');

const submissionSchema = new mongoose.Schema({
    assignment: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Assignment',
        required: [true, 'Assignment is required for a submission.']
    },
    student: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Student is required for a submission.']
        // TODO: Validate that this user has 'student' role
    },
    submittedAt: {
        type: Date,
        default: Date.now
    },
    fileUrl: { // URL to the student's submitted file
        type: String,
        trim: true
    },
    content: { // For text-based submissions directly in a form
        type: String,
        trim: true
    },
    grade: {
        type: Number,
        min: [0, 'Grade cannot be negative.']
        // TODO: Consider validating against assignment.totalMarks if possible
    },
    teacherFeedback: {
        type: String,
        trim: true
    },
    status: {
        type: String,
        enum: ['Submitted', 'Late', 'Graded', 'Resubmitted'],
        default: 'Submitted'
    },
    gradedAt: { // Timestamp for when the grading was done
        type: Date
    },
    gradedBy: { // Teacher who graded it
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
        // TODO: Validate that this user has 'teacher' or 'admin' role
    }
}, { timestamps: true }); // Adds createdAt and updatedAt

// Ensure a student can submit only one submission per assignment
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

// Pre-save hook to check if submission is late
submissionSchema.pre('save', async function(next) {
    if (this.isNew || this.isModified('submittedAt')) { // Only on creation or if submittedAt changes
        try {
            const assignment = await mongoose.model('Assignment').findById(this.assignment);
            if (assignment && this.submittedAt > assignment.dueDate) {
                if (!assignment.allowSubmissionsAfterDueDate) {
                    // Option 1: Prevent saving late submission if not allowed
                    // return next(new Error('Submission is past due date and late submissions are not allowed.'));
                    // Option 2: Mark as late but still save
                    this.status = 'Late';
                } else {
                     this.status = 'Late'; // Still mark as late even if allowed
                }
            }
        } catch (error) {
            return next(error);
        }
    }
    next();
});

// When grade is set, update status to 'Graded' and set gradedAt
submissionSchema.pre('save', function(next) {
    if (this.isModified('grade') && this.grade !== null && this.grade !== undefined) {
        this.status = 'Graded';
        this.gradedAt = new Date();
    }
    next();
});


const Submission = mongoose.model('Submission', submissionSchema);
module.exports = Submission;
