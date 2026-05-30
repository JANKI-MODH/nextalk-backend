// Import Socket.io Server class to create WebSocket server
const { Server } = require('socket.io');
// Import chat event handlers
const { setupChatEvents } = require('../sockets/chatSocket');

// Import user service for presence updates
const userService = require('../services/userService');

// Import jsonwebtoken for verifying user authentication tokens
const jwt = require('jsonwebtoken');

// This variable will hold our Socket.io server instance
// We declare it here but initialize it later so other files can access it
let io;

// Track all connected users in memory
// Map structure: key = userId, value = {socketId, username, currentRoom}
// Example: Map { 1 => {socketId: "abc123", username: "john_doe", currentRoom: 1} }
let connectedUsers = new Map();

/**
 * Initialize Socket.io server and attach it to our HTTP server
 * @param {http.Server} server - The HTTP server from Express
 * @returns {Server} - The Socket.io server instance
 * 
 * WHY: Socket.io needs to attach to an existing HTTP server to work
 * HOW: We wrap the HTTP server with Socket.io to handle both HTTP and WebSocket connections
 */
const initializeSocket = (server) => {
    // Create new Socket.io server attached to our HTTP server
    io = new Server(server, {
        cors: {
            // Allow connections from our frontend (React running on port 5173)
            origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true, // Allow cookies and auth headers
        },
    });

    // ============================================================
    // SOCKET.IO MIDDLEWARE - RUNS BEFORE ANY CONNECTION IS ESTABLISHED
    // ============================================================
    // This function runs for EVERY connection attempt BEFORE the connection is accepted
    // Think of it like the protect middleware for HTTP routes
    io.use(async (socket, next) => {
        try {
            // Get the authentication token from the client's handshake
            // Client sends: { auth: { token: "eyJhbGci..." } }
            const token = socket.handshake.auth.token;
            
            // If no token provided, reject the connection
            if (!token) {
                console.log('❌ Socket connection rejected: No token provided');
                return next(new Error('Authentication required'));
            }

            // Verify the JWT token using our secret key
            // If token is invalid or expired, this throws an error
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Token is valid! Attach user information to the socket object
            // These values will be available in all event handlers
            socket.userId = decoded.id;        // User's ID from database
            socket.username = decoded.username; // User's username
            
            console.log(`✅ Socket authenticated for user: ${socket.username} (ID: ${socket.userId})`);
            
            // Connection is allowed - proceed
            next();
            
        } catch (error) {
            // Token verification failed - reject the connection
            console.error('❌ Socket auth error:', error.message);
            next(new Error('Invalid token'));
        }
    });

    // ============================================================
    // MAIN CONNECTION HANDLER - RUNS AFTER MIDDLEWARE PASSES
    // ============================================================
    // This function runs for EACH user that successfully connects
    // MAIN CONNECTION HANDLER - RUNS AFTER MIDDLEWARE PASSES
    io.on('connection', (socket) => {
        console.log(`🔌 User CONNECTED: ${socket.username} (ID: ${socket.userId})`);
        
        // ============================================================
        // PRESENCE: Update user status to ONLINE in database
        // ============================================================
        (async () => {
            try {
                await userService.updateUserStatus(socket.userId, 'online');
                await userService.updateLastSeen(socket.userId);
                console.log(`✅ User ${socket.username} marked as ONLINE in database`);
            } catch (error) {
                console.error(`❌ Failed to update user status: ${error.message}`);
            }
        })();
        
        // Store this connected user in our Map for presence tracking
        connectedUsers.set(socket.userId, {
            socketId: socket.id,
            username: socket.username,
            userId: socket.userId,
            currentRoom: null,
            connectedAt: new Date().toISOString()
        });

        // ============================================================
        // BROADCAST ONLINE STATUS TO ALL USERS
        // ============================================================
        // Notify ALL connected users that this user came online
        io.emit('user_status_change', {
            userId: socket.userId,
            username: socket.username,
            status: 'online',
            timestamp: new Date().toISOString()
        });

        // Setup chat events
        setupChatEvents(socket, io);

        // ============================================================
        // EVENT: join_room - WITH PRESENCE TRACKING
        // ============================================================
        socket.on('join_room', async (data) => {
            const { roomId } = data;
            const roomIdStr = roomId.toString();
            
            // Add this socket to the room
            socket.join(roomIdStr);
            
            // Update our tracking map with user's current room
            const user = connectedUsers.get(socket.userId);
            if (user) {
                user.currentRoom = roomId;
                connectedUsers.set(socket.userId, user);
            }
            
            // ============================================================
            // PRESENCE: Update user's active room in database
            // ============================================================
            try {
                await userService.updateUserActiveRoom(socket.userId, roomId);
                await userService.updateLastSeen(socket.userId);
                console.log(`📌 User ${socket.username} joined room ${roomId}`);
            } catch (error) {
                console.error(`❌ Failed to update active room: ${error.message}`);
            }
            
            // ============================================================
            // Send current online users in this room to the new joiner
            // ============================================================
            try {
                const onlineUsersInRoom = await userService.getOnlineUsersInRoom(roomId);
                socket.emit('room_online_users', {
                    roomId: roomId,
                    users: onlineUsersInRoom,
                    count: onlineUsersInRoom.length
                });
            } catch (error) {
                console.error(`❌ Failed to get online users: ${error.message}`);
            }
            
            // Notify OTHER users in the room that someone joined
            socket.to(roomIdStr).emit('user_joined_room', {
                userId: socket.userId,
                username: socket.username,
                status: 'online',
                message: `${socket.username} joined the room`,
                timestamp: new Date().toISOString()
            });
        });

        // ============================================================
        // EVENT: leave_room - WITH PRESENCE TRACKING
        // ============================================================
        socket.on('leave_room', async (data) => {
            const { roomId } = data;
            const roomIdStr = roomId.toString();
            
            socket.leave(roomIdStr);
            
            console.log(`🚪 User ${socket.username} LEFT room ${roomId}`);
            
            // Update tracking (don't clear active room immediately, user might be AFK)
            const user = connectedUsers.get(socket.userId);
            if (user && user.currentRoom === roomId) {
                user.currentRoom = null;
                connectedUsers.set(socket.userId, user);
            }
            
            // Notify other users in the room
            socket.to(roomIdStr).emit('user_left_room', {
                userId: socket.userId,
                username: socket.username,
                message: `${socket.username} left the room`,
                timestamp: new Date().toISOString()
            });
        });

        // ============================================================
        // EVENT: presence_ping - Heartbeat to keep presence alive
        // ============================================================
        // Client sends this every 30 seconds to show they're still active
        socket.on('presence_ping', async () => {
            try {
                await userService.updateLastSeen(socket.userId);
                // Optional: update last_active_room if needed
            } catch (error) {
                console.error(`❌ Presence ping failed: ${error.message}`);
            }
        });

        // ============================================================
        // EVENT: disconnect - WITH CLEANUP
        // ============================================================
        socket.on('disconnect', async (reason) => {
            console.log(`🔌 User DISCONNECTED: ${socket.username} (Reason: ${reason})`);
            
            // Get user info before removing from map
            const user = connectedUsers.get(socket.userId);
            
            // ============================================================
            // PRESENCE: Update user status to OFFLINE in database
            // ============================================================
            try {
                await userService.updateUserStatus(socket.userId, 'offline');
                await userService.updateLastSeen(socket.userId);
                console.log(`✅ User ${socket.username} marked as OFFLINE in database`);
            } catch (error) {
                console.error(`❌ Failed to update offline status: ${error.message}`);
            }
            
            if (user && user.currentRoom) {
                // Notify others in the room that user went offline
                io.to(user.currentRoom.toString()).emit('user_offline', {
                    userId: socket.userId,
                    username: socket.username,
                    status: 'offline',
                    last_seen: new Date().toISOString(),
                    message: `${socket.username} went offline`,
                    timestamp: new Date().toISOString()
                });
            }
            
            // Remove user from connected users map
            connectedUsers.delete(socket.userId);
            
            // Broadcast to ALL users that someone went offline
            io.emit('user_status_change', {
                userId: socket.userId,
                username: socket.username,
                status: 'offline',
                last_seen: new Date().toISOString(),
                timestamp: new Date().toISOString()
            });
            
            console.log(`📊 Current online users: ${connectedUsers.size}`);
        });
    });

    console.log('🔌 Socket.io server initialized successfully');
    return io;
};

/**
 * Get the Socket.io server instance from anywhere in the app
 * @returns {Server} - Socket.io server instance
 * 
 * WHY: Other files (like chatSocket.js) need access to io for broadcasting
 */
const getIo = () => {
    if (!io) {
        throw new Error('Socket.io not initialized. Call initializeSocket first.');
    }
    return io;
};

/**
 * Get all currently connected users
 * @returns {Map} - Map of connected users
 * 
 * WHY: Frontend needs to know who is online for presence feature
 */
const getConnectedUsers = () => {
    return connectedUsers;
};

// Export all functions so other files can use them
module.exports = { initializeSocket, getIo, getConnectedUsers };