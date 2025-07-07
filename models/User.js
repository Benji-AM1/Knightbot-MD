const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: [true, 'Username is required.'],
        unique: true,
        trim: true,
        minlength: [3, 'Username must be at least 3 characters long.']
    },
    email: {
        type: String,
        required: [true, 'Email is required.'],
        unique: true,
        trim: true,
        lowercase: true,
        match: [/.+\@.+\..+/, 'Please fill a valid email address.']
    },
    password: {
        type: String,
        required: [true, 'Password is required.'],
        minlength: [6, 'Password must be at least 6 characters long.']
    },
    role: {
        type: String,
        enum: ['student', 'teacher', 'admin'],
        required: [true, 'User role is required.']
    },
    firstName: {
        type: String,
        trim: true
    },
    lastName: {
        type: String,
        trim: true
    },
    dateJoined: {
        type: Date,
        default: Date.now
    },
    isActive: {
        type: Boolean,
        default: true
    },
    profileImage: {
        type: String, // URL to image
        default: '' // Or a default profile image URL
    },
    // Student-specific fields
    studentDetails: {
        studentId: { type: String, unique: true, sparse: true }, // sparse allows nulls for non-students
        currentGradeLevel: { type: String }, // e.g., '10th Grade', 'Senior'
        major: { type: String }, // If applicable
        enrollmentDate: { type: Date },
    },
    // Teacher-specific fields
    teacherDetails: {
        employeeId: { type: String, unique: true, sparse: true },
        department: { type: String },
        officeLocation: { type: String },
        qualifications: [String], // e.g., ['PhD in Physics', 'M.Ed']
    }
}, { timestamps: true }); // Adds createdAt and updatedAt timestamps

// Pre-save hook to hash password
userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) {
        return next();
    }
    try {
        const salt = await bcrypt.genSalt(10);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Method to compare password for login
userSchema.methods.comparePassword = async function(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

// Virtual for full name
userSchema.virtual('fullName').get(function() {
    if (this.firstName && this.lastName) {
        return `${this.firstName} ${this.lastName}`;
    }
    if (this.firstName) {
        return this.firstName;
    }
    if (this.lastName) {
        return this.lastName;
    }
    return this.username; // Fallback to username
});

// Ensure virtuals are included when converting to JSON/Object
userSchema.set('toJSON', { virtuals: true });
userSchema.set('toObject', { virtuals: true });


const User = mongoose.model('User', userSchema);
module.exports = User;
