const mongoose = require('mongoose');

const announcementSchema = new mongoose.Schema({
    title: {
        type: String,
        required: [true, 'Announcement title is required.'],
        trim: true
    },
    content: {
        type: String,
        required: [true, 'Announcement content is required.'],
        trim: true
    },
    author: { // User who created the announcement
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
        // TODO: Validate that this user has 'teacher' or 'admin' role
    },
    course: { // Optional: if the announcement is specific to a course
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course'
    },
    audienceRoles: [{ // Who is this announcement for?
        type: String,
        enum: ['student', 'teacher', 'admin', 'all'] // 'all' can be a general catch-all
    }],
    // Alternatively, or in addition, you might have audienceGroups (e.g., 'grade-10', 'science-department')
    // audienceGroups: [String],

    isPublished: { // To allow drafts
        type: Boolean,
        default: true
    },
    publishDate: { // Date when the announcement should become visible
        type: Date,
        default: Date.now
    },
    expiryDate: { // Optional: when the announcement should no longer be prominently displayed
        type: Date
    }
}, { timestamps: true }); // Adds createdAt and updatedAt

announcementSchema.index({ course: 1, publishDate: -1 });
announcementSchema.index({ publishDate: -1 });


// Example: Find announcements relevant for a specific user role and optionally a course
announcementSchema.statics.findRelevantFor = async function(userRole, courseId = null) {
    const query = {
        isPublished: true,
        publishDate: { $lte: new Date() }, // Published and publish date is in the past
        $or: [
            { expiryDate: { $exists: false } }, // No expiry date
            { expiryDate: { $gt: new Date() } }  // Or expiry date is in the future
        ],
        $or: [
            { audienceRoles: { $in: [userRole, 'all'] } }
        ]
    };

    if (courseId) {
        // If a courseId is provided, find announcements for that course OR general announcements not tied to a specific course
        query.$or.push({ course: courseId }, { course: { $exists: false } });
    } else {
        // If no courseId, only show general announcements (not tied to a specific course) or those targeted to 'all' roles within their scope
         query.course = { $exists: false }; // Default to non-course specific if no course ID
    }
    // This logic might need refinement based on how strictly course-specific vs general announcements are handled.
    // The current logic for courseId might be too broad if we only want course-specific OR truly global ones.

    return this.find(query).sort({ publishDate: -1 });
};


const Announcement = mongoose.model('Announcement', announcementSchema);
module.exports = Announcement;
