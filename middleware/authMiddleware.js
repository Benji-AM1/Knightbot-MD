const jwt = require('jsonwebtoken');
const User = require('../models/User'); // Assuming User model path

// Middleware to protect routes
const protect = async (req, res, next) => {
    let token;

    // Check for token in cookies (for web clients)
    if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    }
    // Fallback: Check for token in Authorization header (for API clients, mobile apps, etc.)
    // else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    //     token = req.headers.authorization.split(' ')[1];
    // }

    if (!token) {
        // For web pages, redirect to login
        if (req.accepts('html')) { // Check if the request prefers HTML
            return res.status(401).redirect('/login?message=Please login to access this page.');
        }
        // For API requests, send JSON error
        return res.status(401).json({ message: 'Not authorized, no token provided.' });
    }

    try {
        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Attach user to request object (excluding password)
        // We could fetch from DB here for always fresh user data, but token payload is faster.
        // For critical role checks or if user data changes frequently, DB fetch is safer.
        req.user = decoded.user; // The payload structure is { user: { id, role, username } }

        // Optional: Fetch full user object from DB if needed for further operations or checks
        // req.dbUser = await User.findById(decoded.user.id).select('-password');
        // if (!req.dbUser) {
        //     return res.status(401).json({ message: 'User not found.' });
        // }
        // if (!req.dbUser.isActive) {
        //      return res.status(403).json({ message: 'Account is deactivated.' });
        // }


        next();
    } catch (error) {
        console.error('Token verification error:', error.message);
        if (req.accepts('html')) {
             // Clear invalid token cookie before redirecting
            res.cookie('token', '', { httpOnly: true, expires: new Date(0) });
            return res.status(401).redirect('/login?message=Session expired or invalid. Please login again.');
        }
        return res.status(401).json({ message: 'Not authorized, token failed.' });
    }
};

// Middleware to authorize based on user roles
const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !req.user.role) {
            // This should ideally not happen if 'protect' middleware runs first
            if (req.accepts('html')) {
                return res.status(401).redirect('/login?message=Authorization error. Please login.');
            }
            return res.status(401).json({ message: 'User role not available for authorization.' });
        }

        if (!roles.includes(req.user.role)) {
            if (req.accepts('html')) {
                // You might want a specific 'unauthorized' page or redirect to dashboard with a message
                return res.status(403).render('unauthorized', { // Need an unauthorized.ejs view
                    title: 'Access Denied',
                    message: `Your role (${req.user.role}) is not authorized to access this resource.`,
                    user: req.user
                });
            }
            return res.status(403).json({ message: `User role '${req.user.role}' is not authorized to access this route.` });
        }
        next();
    };
};

module.exports = { protect, authorize };
