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
 * Get all messages for a specific room
 * @param {number} roomId - ID of the room
 * @param {number} limit - Maximum number of messages (default 50)
 * @returns {Promise<Array>} - List of messages with sender info
 */
const getMessagesByRoom = async (roomId, limit = 50) => {
    const result = await pool.query(
        `SELECT m.id, m.message, m.created_at,
         m.room_id, m.sender_id,
         u.username as sender_name,
         u.email as sender_email
         FROM messages m
         JOIN users u ON m.sender_id = u.id
         WHERE m.room_id = $1
         ORDER BY m.created_at ASC
         LIMIT $2`,
        [roomId, limit]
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