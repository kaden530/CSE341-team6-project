import { createUser, findUserByEmail, verifyPassword } from '../models/users.js';

const showUserRegistrationForm = (req, res) => {
    return res.render('register', { title: 'Register' });
};

const processUserRegistrationForm = async (req, res) => {
    const { displayName, username, email, password } = req.body;
    if (![displayName, username, email, password].every((value) => typeof value === 'string' && value.trim())) {
        req.flash('error', 'Please complete every field.');
        return res.redirect('/register');
    }

    if (password.length < 8) {
        req.flash('error', 'Password must be at least 8 characters long.');
        return res.redirect('/register');
    }

    try {
        await createUser({
            displayName: displayName.trim(),
            username: username.trim().toLowerCase(),
            email: email.trim().toLowerCase(),
            password
        });
        req.flash('success', 'Registration successful! Please log in.');
        return res.redirect('/login');
    } catch (error) {
        console.error('Error registering user:', error);
        req.flash('error', 'An error occurred during registration. Please try again.');
        return res.redirect('/register');
    }
};

const showLoginForm = (req, res) => {
    return res.render('login', {
        title: 'Login',
        loggedOut: req.query.loggedOut === '1'
    });
};

const regenerateSession = (req) => new Promise((resolve, reject) => {
    req.session.regenerate((error) => error ? reject(error) : resolve());
});

const saveSession = (req) => new Promise((resolve, reject) => {
    req.session.save((error) => error ? reject(error) : resolve());
});

const processLoginForm = async (req, res) => {
    const { email, password } = req.body;

    try {
        if (typeof email !== 'string' || typeof password !== 'string') {
            req.flash('error', 'Invalid email or password.');
            return res.redirect('/login');
        }

        const user = await findUserByEmail(email.trim());
        if (!user || !(await verifyPassword(password, user.passwordHash))) {
            req.flash('error', 'Invalid email or password.');
            return res.redirect('/login');
        }

        await regenerateSession(req);
        req.session.user = {
            id: user._id.toString(),
            displayName: user.displayName,
            username: user.username,
            email: user.email,
            role: user.role.name
        };
        req.flash('success', 'Login successful!');
        await saveSession(req);
        return res.redirect('/account');
    } catch (error) {
        console.error('Error during login:', error);
        req.flash('error', 'An error occurred during login. Please try again.');
        return res.redirect('/login');
    }
};

const processLogout = (req, res, next) => {
    req.session.destroy((error) => {
        if (error) {
            return next(error);
        }
        res.clearCookie('connect.sid');
        return res.redirect('/login?loggedOut=1');
    });
};

export { showUserRegistrationForm, processUserRegistrationForm, processLoginForm, processLogout, showLoginForm};