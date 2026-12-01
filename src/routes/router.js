import railTripsRouter from './trips.js';
import { trainsPage } from './trains.js';
import apiRoutes from './api-routes.js';
import { Router } from 'express';
import { homePage, aboutPage, testErrorPage } from './index.js';
import {
    showUserRegistrationForm,
    processUserRegistrationForm,
    showLoginForm,
    processLoginForm,
    processLogout
} from '../controllers/authentication.js';
import { accountPage, adminDashboardPage, adminUsersPage } from '../controllers/account.js';
import apiRoutes from './api-routes.js';
import {
    requirePageLogin,
    requirePageRole
} from '../middleware/auth.js';

const router = Router();

// API routes
router.use(apiRoutes);

// Home page
router.get('/', homePage);

// About page
router.get('/about', aboutPage);

// Trains page
router.get('/trains', trainsPage);

// API routes
router.use('/api', apiRoutes);

// Bookings admin page
router.get('/bookings-admin', bookingsAdminPage);

// Rail trips
router.use('/trips', railTripsRouter);

// Test 500 error page
router.get('/500', testErrorPage);

router.get('/register', showUserRegistrationForm);
router.post('/register', processUserRegistrationForm);
router.get('/login', showLoginForm);
router.post('/login', processLoginForm);
router.post('/logout', processLogout);

router.get('/account', requirePageLogin, accountPage);
router.get('/admin', requirePageRole('admin'), adminDashboardPage);
router.get('/admin/users', requirePageRole('admin'), adminUsersPage);

export default router;