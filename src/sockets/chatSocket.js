// Import message service to save messages to database
const messageService = require('../services/messageService');

// Import function to get connected users list
const { getConnectedUsers } = require('../config/socket');

/**
 * Setup all chat-related Socket.io event handlers for a user
 * @param {Socket} socket - The socket object for the connected user
 * @param {Server} io - The Socket.io server instance for broadcasting
 * 
 * WHY: This function organizes all chat events in one place
 * WHEN: Called once for every user when they connect
 */
const setupChatEvents = (socket, io) => {
    
    // ============================================================
    // EVENT: send_message - User sends a new message to a room
    // ============================================================
    // WHAT: Saves message to database, then broadcasts to everyone in the room
    // WHEN: User types message and clicks send button
    // DATA EXPECTED: { roomId: 1, message: "Hello everyone!" }
    socket.on('send_message', async (data) => {
        try {
            // Extract data sent from client
            const { roomId, message } = data;
            
            // Get user info from socket (attached by auth middleware)
            const userId = socket.userId;
            const username = socket.username;

            console.log(`💬 New message from ${username} in room ${roomId}: "${message.substring(0, 50)}${message.length > 50 ? '...' : ''}"`);

            // ============================================================
            // VALIDATION - Check if message is valid
            // ============================================================
            if (!message || message.trim() === '') {
                console.log('⚠️ Empty message ignored');
                return; // Don't process empty messages
            }

            // ============================================================
            // STEP 1: Save message to PostgreSQL database
            // ============================================================
            // WHY: Messages must be stored permanently so they appear when user reloads
            // We save FIRST then broadcast to ensure message isn't lost if DB fails
            const savedMessage = await messageService.saveMessage(
                parseInt(roomId),  // Convert to number
                userId,             // Who sent it
                message.trim()      // Remove extra spaces
            );

            console.log(`💾 Message saved to database with ID: ${savedMessage.id}`);

            // ============================================================
            // STEP 2: Prepare message data to send to all clients
            // ============================================================
            const messageData = {
                id: savedMessage.id,           // Database ID
                roomId: parseInt(roomId),      // Room ID
                message: savedMessage.message, // The actual message text
                sender: {
                    id: userId,                // Sender's user ID
                    username: username,        // Sender's username
                },
                createdAt: savedMessage.created_at, // Timestamp from DB
            };

            // ============================================================
            // STEP 3: Broadcast to EVERYONE in the room (including sender)
            // ============================================================
            // io.to(roomId) sends to ALL sockets in that room
            // This includes the sender (so they see their own message instantly)
            io.to(roomId.toString()).emit('receive_message', messageData);

            console.log(`✅ Message broadcasted to room ${roomId}`);

        } catch (error) {
            // If anything goes wrong, log error and notify sender
            console.error('❌ Error sending message:', error);
            
            // Send error back to ONLY the sender
            socket.emit('error', { 
                message: 'Failed to send message. Please try again.' 
            });
        }
    });

    // ============================================================
    // EVENT: typing_start - User started typing a message
    // ============================================================
    // WHAT: Notifies other users that someone is typing
    // WHEN: User presses a key in the message input box
    // WHY: Creates real-time feel like WhatsApp/Slack
    socket.on('typing_start', (data) => {
        const { roomId } = data;
        
        console.log(`⌨️ User ${socket.username} started typing in room ${roomId}`);
        
        // Send to EVERYONE EXCEPT the sender
        // socket.to() excludes the sender, socket.broadcast also works
        socket.to(roomId.toString()).emit('user_typing', {
            userId: socket.userId,
            username: socket.username,
            isTyping: true,  // True = started typing
            timestamp: new Date().toISOString()
        });
    });

    // ============================================================
    // EVENT: typing_stop - User stopped typing
    // ============================================================
    // WHAT: Notifies other users that typing has stopped
    // WHEN: User stops typing (debounced) or sends message
    socket.on('typing_stop', (data) => {
        const { roomId } = data;
        
        console.log(`⌨️ User ${socket.username} stopped typing in room ${roomId}`);
        
        // Send to EVERYONE EXCEPT the sender
        socket.to(roomId.toString()).emit('user_typing', {
            userId: socket.userId,
            username: socket.username,
            isTyping: false,  // False = stopped typing
            timestamp: new Date().toISOString()
        });
    });

    // ============================================================
    // EVENT: get_online_users - Request list of online users in a room
    // ============================================================
    // WHAT: Returns list of users currently online in a specific room
    // WHEN: User joins a room or clicks "Show online users"
    socket.on('get_online_users', (data) => {
        const { roomId } = data;
        
        // Get all connected users from our tracking Map
        const allConnectedUsers = getConnectedUsers();
        
        // Filter users who are in this specific room
        const onlineUsersInRoom = [];
        
        // Loop through all connected users
        allConnectedUsers.forEach((user, userId) => {
            // Check if user's current room matches requested room
            if (user.currentRoom === roomId) {
                onlineUsersInRoom.push({
                    id: userId,
                    username: user.username,
                });
            }
        });
        
        console.log(`👥 Online users in room ${roomId}: ${onlineUsersInRoom.length}`);
        
        // Send the list back to ONLY the requesting user
        socket.emit('online_users_list', { 
            users: onlineUsersInRoom,
            roomId: roomId,
            count: onlineUsersInRoom.length
        });
    });
};

// Export the function so socket.js can use it
module.exports = { setupChatEvents };