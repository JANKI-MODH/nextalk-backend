const express = require('express');
const { register, login } = require('../controllers/userController');
const { protect } = require('../middleware/authMiddleware'); 

const router = express.Router();

// Public routes (no authentication needed)
router.post('/register', register);
router.post('/login', login);

router.get('/profile', protect, (req, res) => {  
    res.status(200).json({
        success: true,
        user: req.user
    });
});

module.exports = router;