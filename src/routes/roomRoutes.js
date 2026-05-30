const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
    createRoom,
    getAllRooms,
    getRoomById,
    joinRoom,
    getMyRooms,
} = require('../controllers/roomController');

const router = express.Router();

// All room routes require authentication
router.use(protect);

// Room routes
router.post('/', createRoom);           // Create room
router.get('/', getAllRooms);           // Get all rooms
router.get('/my/rooms', getMyRooms);    // Get my rooms (must be BEFORE /:id)
router.get('/:id', getRoomById);        // Get single room
router.post('/:id/join', joinRoom);     // Join room

module.exports = router;