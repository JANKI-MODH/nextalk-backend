require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const compression = require('compression'); // ← NEW: Compresses responses
const helmet = require('helmet'); // ← NEW: Security headers
const { testConnection } = require('./config/db');
const { initializeSocket } = require('./config/socket');

// Import routes
const userRoutes = require('./routes/userRoutes');
const roomRoutes = require('./routes/roomRoutes');
const messageRoutes = require('./routes/messageRoutes');
const presenceRoutes = require('./routes/presenceRoutes');

// Initialize express app
const app = express();
const server = http.createServer(app);

// ============================================================
// PRODUCTION MIDDLEWARE
// ============================================================
// Helmet adds security headers to protect against common attacks
app.use(helmet());

// Compression reduces response size (makes app faster)
app.use(compression());

// CORS - Allow frontend to connect
app.use(cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
}));

// Parse JSON and URL encoded bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================
// HEALTH CHECK (Important for Render)
// ============================================================
// Render uses this to check if your app is alive
app.get('/health', (req, res) => {
    res.status(200).json({ 
        status: 'ok', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// ============================================================
// API ROUTES
// ============================================================
app.get('/', (req, res) => {
    res.json({ 
        message: 'NexTalk API is running!',
        version: '1.0.0',
        endpoints: {
            auth: '/api/auth',
            rooms: '/api/rooms',
            messages: '/api/messages',
            presence: '/api/presence'
        }
    });
});

app.use('/api/auth', userRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/presence', presenceRoutes);

// ============================================================
// ERROR HANDLING (Production)
// ============================================================
// Catch 404 errors
app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        message: 'Route not found' 
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ 
        success: false, 
        message: 'Internal server error' 
    });
});

// ============================================================
// START SERVER
// ============================================================
const startServer = async () => {
    try {
        // Test database connection
        await testConnection();
        
        // Initialize Socket.io
        initializeSocket(server);
        
        // Start listening
        const PORT = process.env.PORT || 5000;
        server.listen(PORT, () => {
            console.log(`🚀 NexTalk Server running on port ${PORT}`);
            console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`🔌 WebSocket ready`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

startServer();