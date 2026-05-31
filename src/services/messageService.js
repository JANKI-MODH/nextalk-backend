const { pool } = require('../config/db');

/**
 * Save a new message to database
 * @param {number} roomId - ID of the room
 * @param {number} senderId - ID of the user sending message
 * @param {string} message - The message content
 * @returns {Promise<Object>} - Saved message with timestamp
 */
const saveMessage = async (roomId, senderId, message) => {
    const result = await pool.query(
        `INSERT INTO messages (room_id, sender_id, message) 
         VALUES ($1, $2, $3) 
         RETURNING id, room_id, sender_id, message, created_at`,
        [roomId, senderId, message]
    );
    return result.rows[0];
};

/**
 * Get messages for a specific room with pagination
 * @param {number} roomId - Room ID
 * @param {number} page - Page number (1-based)
 * @param {number} limit - Messages per page
 * @returns {Promise<Array>} - List of messages
 */
const getMessagesByRoom = async (roomId, page = 1, limit = 50) => {
    const offset = (page - 1) * limit;
    const result = await pool.query(
        `SELECT m.id, m.message, m.created_at,
         m.room_id, m.sender_id,
         u.username as sender_name,
         u.email as sender_email
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE m.room_id = $1
         ORDER BY m.created_at ASC  -- This ensures oldest first
         LIMIT $2 OFFSET $3`,
        [roomId, limit, offset]
    );
    return result.rows;
};

/**
 * Get last N messages for a room (for initial load)
 * @param {number} roomId - ID of the room
 * @param {number} limit - Number of messages to get
 * @returns {Promise<Array>} - Recent messages
 */
const getRecentMessages = async (roomId, limit = 50) => {
    const result = await pool.query(
        `SELECT m.id, m.message, m.created_at,
         m.room_id, m.sender_id,
         u.username as sender_name,
         u.email as sender_email
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE m.room_id = $1
         ORDER BY m.created_at DESC
         LIMIT $2`,
        [roomId, limit]
    );
    // Reverse to show oldest first
    return result.rows.reverse();
};

/**
 * Delete a message (optional - for future feature)
 * @param {number} messageId - ID of the message
 * @param {number} userId - User ID (to verify ownership)
 * @returns {Promise<boolean>} - True if deleted
 */
const deleteMessage = async (messageId, userId) => {
    const result = await pool.query(
        `DELETE FROM messages 
         WHERE id = $1 AND sender_id = $2
         RETURNING id`,
        [messageId, userId]
    );
    return result.rows.length > 0;
};

module.exports = {
    saveMessage,
    getMessagesByRoom,
    getRecentMessages,
    deleteMessage,
};