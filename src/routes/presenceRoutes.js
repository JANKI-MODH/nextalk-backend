const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const userService = require('../services/userService');

const router = express.Router();

// All presence routes require authentication
router.use(protect);

/**
 * Get current user's presence info
 * GET /api/presence/me
 */
router.get('/me', async (req, res) => {
    try {
        const presence = await userService.getUserPresence(req.user.id);
        res.status(200).json({
            success: true,
            presence: presence
        });
    } catch (error) {
        console.error('Get my presence error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

/**
 * Get all online users
 * GET /api/presence/online
 */
router.get('/online', async (req, res) => {
    try {
        const onlineUsers = await userService.getOnlineUsers();
        res.status(200).json({
            success: true,
            count: onlineUsers.length,
            users: onlineUsers
        });
    } catch (error) {
        console.error('Get online users error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

/**
 * Get online users in a specific room
 * GET /api/presence/room/:roomId/online
 */
router.get('/room/:roomId/online', async (req, res) => {
    try {
        const roomId = parseInt(req.params.roomId);
        const onlineUsers = await userService.getOnlineUsersInRoom(roomId);
        res.status(200).json({
            success: true,
            roomId: roomId,
            count: onlineUsers.length,
            users: onlineUsers
        });
    } catch (error) {
        console.error('Get room online users error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

module.exports = router;