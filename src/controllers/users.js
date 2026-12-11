import {
  getAllUsers,
  getUserById,
  updateUserById,
  deleteUserById
} from '../models/users.js';

const getUsers = async (req, res) => {
  try {

    const sessionUser = req.session.user;

    if (!sessionUser) {
      return res.status(401).json({
        error: 'Authentication required'
      });
    }

    if (sessionUser.role === 'admin') {

      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 10;

      const search = (req.query.search || '').toLowerCase();
      const role = req.query.role || '';

      let users = await getAllUsers();  

      users = users.filter((user) => {
        const matchesRole =
          !role ||
          user.role?.name?.toLowerCase() === role.toLowerCase();          

        const matchesSearch =
          !search ||
          user.username?.toLowerCase().includes(search) ||
          user.email?.toLowerCase().includes(search) ||
          user.displayName?.toLowerCase().includes(search);

        return matchesRole && matchesSearch;
      });

      users.sort((a, b) =>
        a.username.localeCompare(b.username)
      );

      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;

      const paginatedUsers = users.slice(
        startIndex,
        endIndex
      );

      return res.json({
        users: paginatedUsers,
        currentPage: page,
        totalPages: Math.ceil(users.length / limit)
      });
    }

    const user = await getUserById(sessionUser.id);

    return res.json([user]);

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: 'Failed to load users'
    });

  }
};

const getSingleUser = async (req, res) => {
  try {

    const user = await getUserById(req.params.id);

    if (!user) {
      return res.status(404).json({
        error: 'User not found'
      });
    }

    return res.json(user);

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: 'Failed to load user'
    });

  }
};

const updateUser = async (req, res) => {

  try {

    const sessionUser = req.session.user;
    const targetUserId = req.params.id;

    const isAdmin =
      sessionUser.role === 'admin';

    const isOwner =
      sessionUser.id === targetUserId;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        error: 'Unauthorized'
      });
    }

    const updates = {
      displayName: req.body.displayName,
      username: req.body.username,
      email: req.body.email
    };

    const updatedUser =
      await updateUserById(
        targetUserId,
        updates
      );

    return res.json(updatedUser);

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: 'Failed to update user'
    });

  }

};

const deleteUser = async (req, res) => {

  try {

    const sessionUser = req.session.user;
    const targetUserId = req.params.id;

    const isAdmin =
      sessionUser.role === 'admin';

    const isOwner =
      sessionUser.id === targetUserId;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        error: 'Unauthorized'
      });
    }

    await deleteUserById(targetUserId);

    return res.json({
      success: true
    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({
      error: 'Failed to delete user'
    });

  }

};

export { getUsers, getSingleUser, updateUser, deleteUser };