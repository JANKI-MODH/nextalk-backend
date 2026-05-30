const { pool } = require('../config/db');

/**
 * Create a new room
 * @param {string} name - Room name
 * @param {number} createdBy - User ID of creator
 * @returns {Promise<Object>} - Created room
 */
const createRoom = async (name, createdBy) => {
    const result = await pool.query(
        `INSERT INTO rooms (name, created_by) 
         VALUES ($1, $2) 
         RETURNING id, name, created_by, created_at`,
        [name, createdBy]
    );
    return result.rows[0];
};

/**
 * Get all rooms with member count
 * @returns {Promise<Array>} - List of all rooms
 */
const getAllRooms = async () => {
    const result = await pool.query(
        `SELECT r.id, r.name, r.created_by, r.created_at,
         u.username as creator_name,
         COUNT(rm.user_id) as member_count
         FROM rooms r
         LEFT JOIN users u ON r.created_by = u.id
         LEFT JOIN room_members rm ON r.id = rm.room_id
         GROUP BY r.id, u.username
         ORDER BY r.created_at DESC`
    );
    return result.rows;
};

/**
 * Get room by ID
 * @param {number} roomId - Room ID
 * @returns {Promise<Object|null>} - Room object or null
 */
const getRoomById = async (roomId) => {
    const result = await pool.query(
        `SELECT r.id, r.name, r.created_by, r.created_at,
         u.username as creator_name
         FROM rooms r
         LEFT JOIN users u ON r.created_by = u.id
         WHERE r.id = $1`,
        [roomId]
    );
    return result.rows[0] || null;
};

/**
 * Add user to a room (join room)
 * @param {number} roomId - Room ID
 * @param {number} userId - User ID
 * @returns {Promise<Object>} - Join record
 */
const addUserToRoom = async (roomId, userId) => {
    const result = await pool.query(
        `INSERT INTO room_members (room_id, user_id) 
         VALUES ($1, $2) 
         ON CONFLICT (room_id, user_id) DO NOTHING
         RETURNING room_id, user_id, joined_at`,
        [roomId, userId]
    );
    return result.rows[0];
};

/**
 * Check if user is in a room
 * @param {number} roomId - Room ID
 * @param {number} userId - User ID
 * @returns {Promise<boolean>} - True if user is in room
 */
const isUserInRoom = async (roomId, userId) => {
    const result = await pool.query(
        `SELECT 1 FROM room_members 
         WHERE room_id = $1 AND user_id = $2`,
        [roomId, userId]
    );
    return result.rows.length > 0;
};

/**
 * Get all rooms a user has joined
 * @param {number} userId - User ID
 * @returns {Promise<Array>} - List of rooms
 */
const getUserRooms = async (userId) => {
    const result = await pool.query(
        `SELECT r.id, r.name, r.created_by, r.created_at,
         rm.joined_at,
         u.username as creator_name
         FROM room_members rm
         JOIN rooms r ON rm.room_id = r.id
         LEFT JOIN users u ON r.created_by = u.id
         WHERE rm.user_id = $1
         ORDER BY rm.joined_at DESC`,
        [userId]
    );
    return result.rows;
};

/**
 * Get all members of a room
 * @param {number} roomId - Room ID
 * @returns {Promise<Array>} - List of members
 */
const getRoomMembers = async (roomId) => {
    const result = await pool.query(
        `SELECT u.id, u.username, u.email, rm.joined_at
         FROM room_members rm
         JOIN users u ON rm.user_id = u.id
         WHERE rm.room_id = $1
         ORDER BY rm.joined_at ASC`,
        [roomId]
    );
    return result.rows;
};

module.exports = {
    createRoom,
    getAllRooms,
    getRoomById,
    addUserToRoom,
    isUserInRoom,
    getUserRooms,
    getRoomMembers,
};