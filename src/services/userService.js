const { pool } = require('../config/db');

/**
 * Find a user by email
 * @param {string} email - User's email address
 * @returns {Promise<Object|null>} - User object or null
 */
const findUserByEmail = async (email) => {
    const result = await pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
    );
    return result.rows[0] || null;
};

/**
 * Find a user by username
 * @param {string} username - User's username
 * @returns {Promise<Object|null>} - User object or null
 */
const findUserByUsername = async (username) => {
    const result = await pool.query(
        'SELECT * FROM users WHERE username = $1',
        [username]
    );
    return result.rows[0] || null;
};

/**
 * Create a new user
 * @param {string} username - User's username
 * @param {string} email - User's email
 * @param {string} hashedPassword - Bcrypt hashed password
 * @returns {Promise<Object>} - Created user object
 */
const createUser = async (username, email, hashedPassword) => {
    const result = await pool.query(
        `INSERT INTO users (username, email, password) 
         VALUES ($1, $2, $3) 
         RETURNING id, username, email, created_at`,
        [username, email, hashedPassword]
    );
    return result.rows[0];
};
/**
 * Find a user by ID
 * @param {number} id - User's ID
 * @returns {Promise<Object|null>} - User object or null
 */
const findUserById = async (id) => {
    const result = await pool.query(
        'SELECT id, username, email, created_at FROM users WHERE id = $1',
        [id]
    );
    return result.rows[0] || null;
};

/**
 * Find user with password (for login verification)
 * @param {string} email - User's email
 * @returns {Promise<Object|null>} - User object with password
 */
const findUserWithPasswordByEmail = async (email) => {
    const result = await pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
    );
    return result.rows[0] || null;
};

/**
 * Update user's last seen timestamp
 * @param {number} userId - User ID
 * @returns {Promise<void>}
 * 
 * WHY: Track when user was last active
 * WHEN: User disconnects or periodically while online
 */
const updateLastSeen = async (userId) => {
    await pool.query(
        `UPDATE users 
         SET last_seen = CURRENT_TIMESTAMP 
         WHERE id = $1`,
        [userId]
    );
};

/**
 * Update user's online status
 * @param {number} userId - User ID
 * @param {string} status - 'online', 'offline', 'away'
 * @returns {Promise<void>}
 * 
 * WHY: Show if user is currently online
 * WHEN: User connects/disconnects
 */
const updateUserStatus = async (userId, status) => {
    await pool.query(
        `UPDATE users 
         SET status = $1, 
             last_seen = CURRENT_TIMESTAMP 
         WHERE id = $2`,
        [status, userId]
    );
};

/**
 * Update user's last active room
 * @param {number} userId - User ID
 * @param {number} roomId - Room ID
 * @returns {Promise<void>}
 * 
 * WHY: Track which room user is currently in
 * WHEN: User joins a room
 */
const updateUserActiveRoom = async (userId, roomId) => {
    await pool.query(
        `UPDATE users 
         SET last_active_room = $1 
         WHERE id = $2`,
        [roomId, userId]
    );
};

/**
 * Get user presence info
 * @param {number} userId - User ID
 * @returns {Promise<Object>} - User presence data
 * 
 * WHY: Get complete presence info for a user
 */
const getUserPresence = async (userId) => {
    const result = await pool.query(
        `SELECT id, username, email, status, last_seen, last_active_room 
         FROM users 
         WHERE id = $1`,
        [userId]
    );
    return result.rows[0] || null;
};

/**
 * Get all online users
 * @returns {Promise<Array>} - List of online users
 * 
 * WHY: Show who is online in the whole app
 */
const getOnlineUsers = async () => {
    const result = await pool.query(
        `SELECT id, username, email, status, last_seen, last_active_room 
         FROM users 
         WHERE status = 'online' 
         ORDER BY username`
    );
    return result.rows;
};

/**
 * Get online users in a specific room
 * @param {number} roomId - Room ID
 * @returns {Promise<Array>} - List of online users in room
 * 
 * WHY: Show who is online in a specific chat room
 */
const getOnlineUsersInRoom = async (roomId) => {
    const result = await pool.query(
        `SELECT u.id, u.username, u.email, u.status, u.last_seen
         FROM users u
         WHERE u.status = 'online' 
         AND u.last_active_room = $1
         ORDER BY u.username`,
        [roomId]
    );
    return result.rows;
};

module.exports = {
    findUserByEmail,
    findUserByUsername,
    createUser,
    findUserById,
    findUserWithPasswordByEmail,
    updateLastSeen,
    updateUserStatus,
    updateUserActiveRoom,
    getUserPresence,
    getOnlineUsers,
    getOnlineUsersInRoom,
};