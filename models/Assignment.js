const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: [true, 'Course is required for an assignment.']
    },
    title: {
        type: String,
        required: [true, 'Assignment title is required.'],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    dueDate: {
        type: Date,
        required: [true, 'Due date is required.']
    },
    totalMarks: {
        type: Number,
        min: [0, 'Total marks cannot be negative.'],
        default: 100
    },
    fileUrl: { // URL to an assignment document (e.g., PDF, Word doc)
        type: String,
        trim: true
    },
    allowSubmissionsAfterDueDate: {
        type: Boolean,
        default: false
    },
    // Could add a type field if there are different kinds of assignments
    // e.g., type: { type: String, enum: ['quiz', 'homework', 'project'], default: 'homework' }
}, { timestamps: true }); // Adds createdAt and updatedAt

// Index for querying assignments by course and due date
assignmentSchema.index({ course: 1, dueDate: 1 });

// Virtual to check if the assignment is past due (simple check, might need timezone considerations)
assignmentSchema.virtual('isPastDue').get(function() {
    return new Date() > this.dueDate;
});

assignmentSchema.set('toJSON', { virtuals: true });
assignmentSchema.set('toObject', { virtuals: true });

const Assignment = mongoose.model('Assignment', assignmentSchema);
module.exports = Assignment;
