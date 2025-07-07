const mongoose = require('mongoose');

const courseMaterialSchema = new mongoose.Schema({
    course: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true
    },
    title: {
        type: String,
        required: [true, 'Material title is required.'],
        trim: true
    },
    description: {
        type: String,
        trim: true
    },
    fileUrl: { // Path to the uploaded file
        type: String,
        required: [true, 'File URL is required.']
    },
    fileName: { // Original name of the file
        type: String,
        required: true
    },
    fileType: { // MIME type of the file
        type: String
    },
    fileSize: { // Size of the file in bytes
        type: Number
    },
    uploadedBy: { // Teacher who uploaded it
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    // Optional: visibility control, order, etc.
    // isVisibleToStudents: { type: Boolean, default: true },
    // order: { type: Number, default: 0 }
}, { timestamps: true }); // createdAt will be upload date

courseMaterialSchema.index({ course: 1, createdAt: -1 });

const CourseMaterial = mongoose.model('CourseMaterial', courseMaterialSchema);
module.exports = CourseMaterial;
