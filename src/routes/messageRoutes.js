const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { sendMessage, getRoomMessages } = require('../controllers/messageController');

const router = express.Router();

// All message routes require authentication
router.use(protect);

// Routes
router.post('/', sendMessage);                        // Send a message
router.get('/room/:roomId', getRoomMessages);         // Get messages for a room

module.exports = router;