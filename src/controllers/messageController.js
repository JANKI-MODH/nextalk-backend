const messageService = require('../services/messageService');
const roomService = require('../services/roomService');

/**
 * Save a message (HTTP API - for testing)
 * POST /api/messages
 */
const sendMessage = async (req, res) => {
    try {
        const { roomId, message } = req.body;
        const userId = req.user.id; // From auth middleware

        // Validate input
        if (!roomId || !message || message.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Room ID and message are required'
            });
        }

        // Check if room exists
        const room = await roomService.getRoomById(roomId);
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Room not found'
            });
        }

        // Check if user is in the room
        const isMember = await roomService.isUserInRoom(roomId, userId);
        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: 'You are not a member of this room'
            });
        }

        // Save message to database
        const savedMessage = await messageService.saveMessage(
            roomId,
            userId,
            message.trim()
        );

        // Get sender info
        const sender = {
            id: userId,
            username: req.user.username,
            email: req.user.email
        };

        res.status(201).json({
            success: true,
            message: 'Message sent',
            data: {
                id: savedMessage.id,
                roomId: savedMessage.room_id,
                message: savedMessage.message,
                sender: sender,
                createdAt: savedMessage.created_at
            }
        });

    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get messages for a room
 * GET /api/messages/room/:roomId
 */
const getRoomMessages = async (req, res) => {
    try {
        const roomId = parseInt(req.params.roomId);
        const userId = req.user.id;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 50;

        // Check if room exists
        const room = await roomService.getRoomById(roomId);
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Room not found'
            });
        }

        // Check if user is in the room
        const isMember = await roomService.isUserInRoom(roomId, userId);
        if (!isMember) {
            return res.status(403).json({
                success: false,
                message: 'You are not a member of this room'
            });
        }

        // Get messages
        const messages = await messageService.getMessagesByRoom(roomId, page, limit);

        res.status(200).json({
            success: true,
            page: page,
            limit: limit,
            count: messages.length,
            roomId: roomId,
            messages: messages
        });

    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

module.exports = {
    sendMessage,
    getRoomMessages,
};