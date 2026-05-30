const jwt = require('jsonwebtoken');
const userService = require('../services/userService');

/**
 * Authentication Middleware
 * Verifies JWT token and adds user to request object
 */
const protect = async (req, res, next) => {
    try {
        let token;

        // Check if token exists in Authorization header
        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith('Bearer')) {
            // Extract token from "Bearer <token>"
            token = authHeader.split(' ')[1];
        }

        // If no token found
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized. No token provided.'
            });
        }

        // Verify the token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Find user by ID from token (excluding password)
        const user = await userService.findUserById(decoded.id);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not found. Token invalid.'
            });
        }

        // Add user to request object for use in routes
        req.user = user;
        
        // Move to next middleware/route handler
        next();

    } catch (error) {
        console.error('Auth middleware error:', error.message);

        // Different error messages for different JWT errors
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Invalid token. Please login again.'
            });
        }

        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token expired. Please login again.'
            });
        }

        res.status(401).json({
            success: false,
            message: 'Not authorized. Authentication failed.'
        });
    }
};

module.exports = { protect };