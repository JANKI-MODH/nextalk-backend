const roomService = require('../services/roomService');

/**
 * Create a new room
 * POST /api/rooms
 */
const createRoom = async (req, res) => {
    try {
        const { name } = req.body;
        const userId = req.user.id; // From auth middleware

        // Validate input
        if (!name || name.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Room name is required'
            });
        }

        // Create room
        const room = await roomService.createRoom(name.trim(), userId);

        // Auto-join creator to the room
        await roomService.addUserToRoom(room.id, userId);

        res.status(201).json({
            success: true,
            message: 'Room created successfully',
            room: room
        });

    } catch (error) {
        console.error('Create room error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get all rooms
 * GET /api/rooms
 */
const getAllRooms = async (req, res) => {
    try {
        const rooms = await roomService.getAllRooms();
        
        res.status(200).json({
            success: true,
            count: rooms.length,
            rooms: rooms
        });

    } catch (error) {
        console.error('Get all rooms error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get single room by ID
 * GET /api/rooms/:id
 */
const getRoomById = async (req, res) => {
    try {
        const roomId = parseInt(req.params.id);
        const userId = req.user.id;

        // Get room details
        const room = await roomService.getRoomById(roomId);
        
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Room not found'
            });
        }

        // Check if user is in this room
        const isMember = await roomService.isUserInRoom(roomId, userId);
        
        // Get members list
        const members = await roomService.getRoomMembers(roomId);

        res.status(200).json({
            success: true,
            room: room,
            isMember: isMember,
            members: members,
            memberCount: members.length
        });

    } catch (error) {
        console.error('Get room by ID error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Join a room
 * POST /api/rooms/:id/join
 */
const joinRoom = async (req, res) => {
    try {
        const roomId = parseInt(req.params.id);
        const userId = req.user.id;

        // Check if room exists
        const room = await roomService.getRoomById(roomId);
        if (!room) {
            return res.status(404).json({
                success: false,
                message: 'Room not found'
            });
        }

        // Check if already a member
        const alreadyMember = await roomService.isUserInRoom(roomId, userId);
        if (alreadyMember) {
            return res.status(400).json({
                success: false,
                message: 'You are already a member of this room'
            });
        }

        // Add user to room
        const joinRecord = await roomService.addUserToRoom(roomId, userId);

        res.status(200).json({
            success: true,
            message: 'Joined room successfully',
            room: room,
            joined_at: joinRecord.joined_at
        });

    } catch (error) {
        console.error('Join room error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

/**
 * Get rooms that current user has joined
 * GET /api/rooms/my/rooms
 */
const getMyRooms = async (req, res) => {
    try {
        const userId = req.user.id;
        const rooms = await roomService.getUserRooms(userId);
        
        res.status(200).json({
            success: true,
            count: rooms.length,
            rooms: rooms
        });

    } catch (error) {
        console.error('Get my rooms error:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};

module.exports = {
    createRoom,
    getAllRooms,
    getRoomById,
    joinRoom,
    getMyRooms,
};