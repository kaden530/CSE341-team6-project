import User from '../models/schemas/users.js';
import '../models/schemas/roles.js';

const accountPage = async (req, res) => {
    const user = await User.findById(req.user.id)
        .select('displayName username email')
        .lean();

    if (!user) {
        return res.status(404).render('errors/404', { title: 'Account Not Found' });
    }

    return res.render('accountPage', { title: 'My Account', user });
};

const adminUsersPage = async (req, res) => {
    // const users = await User.find({})
    //     .select('displayName username email role')
    //     .populate('role', 'name')
    //     .sort({ displayName: 1 })
    //     .lean();

    return res.render('adminUsers', { title: 'User Management'});
};

const adminDashboardPage = (req, res) => {
    return res.render('adminDashboard', { title: 'Admin Dashboard' });
};

export { accountPage, adminDashboardPage, adminUsersPage };
