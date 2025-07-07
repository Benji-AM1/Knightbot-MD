const mongoose = require('mongoose');

const teacherReviewSchema = new mongoose.Schema({
    teacher: { // The teacher being reviewed
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Teacher being reviewed is required.']
        // TODO: Validate this user has 'teacher' role
    },
    student: { // The student who wrote the review
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, 'Student author of the review is required.']
        // TODO: Validate this user has 'student' role
    },
    course: { // The course in context of which the review is given (optional but recommended)
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course'
    },
    rating: { // Numerical rating, e.g., 1 to 5 stars
        type: Number,
        required: [true, 'Rating is required.'],
        min: [1, 'Rating must be at least 1.'],
        max: [5, 'Rating must be at most 5.'] // Assuming a 1-5 scale
    },
    comment: { // Textual feedback
        type: String,
        trim: true,
        maxlength: [2000, 'Review comment cannot exceed 2000 characters.']
    },
    isAnonymous: { // Whether the student's identity is hidden from the teacher (but known to admin)
        type: Boolean,
        default: true
    },
    // We might add specific aspects for rating, e.g.:
    // teachingQuality: { type: Number, min: 1, max: 5 },
    // responsiveness: { type: Number, min: 1, max: 5 },
    // subjectKnowledge: { type: Number, min: 1, max: 5 },
    // This would replace the single 'rating' field or complement it.
    // For now, a single 'rating' is simpler.

    status: { // For moderation purposes
        type: String,
        enum: ['Pending', 'Approved', 'Rejected'],
        default: 'Pending' // Or 'Approved' if no moderation by default
    },
    moderatorFeedback: { // If rejected or needs changes
        type: String,
        trim: true
    }
}, { timestamps: true }); // createdAt will be the date of review submission

// A student should ideally review a teacher once per course context, or once per semester for a teacher.
// This unique index prevents duplicate reviews by the same student for the same teacher IN THE SAME COURSE.
// If course is null (general review), then student can only review teacher once overall.
// This might need adjustment based on desired review frequency.
teacherReviewSchema.index({ teacher: 1, student: 1, course: 1 }, { unique: true });

// TODO: Add a pre-save hook to ensure the 'student' is actually enrolled in the 'course' if provided,
// and that the 'teacher' is actually teaching that 'course'.

const TeacherReview = mongoose.model('TeacherReview', teacherReviewSchema);
module.exports = TeacherReview;
