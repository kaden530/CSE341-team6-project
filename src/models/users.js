import bcrypt from 'bcrypt';
import Role from './schemas/roles.js';
import User from './schemas/users.js';

const createUser = async ({ displayName, username, email, password }) => {
  const customer = await Role.findOneAndUpdate(
    { name: 'customer' },
    { $setOnInsert: { name: 'customer' } },
    { new: true, upsert: true }
  );

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    displayName,
    username,
    email: email.toLowerCase(),
    passwordHash,
    role: customer._id
  });

  return user._id.toString();
};

const findUserByEmail = async (email) => {
  return User.findOne({ email: email.toLowerCase() }).populate('role');
};

const verifyPassword = async (password, passwordHash) => {
  return bcrypt.compare(password, passwordHash);
};



const getAllUsers = async () => {
 return User.find()
  .select('-passwordHash')
  .populate('role');
};

const getUserById = async (id) => {
 return User.findById(id)
  .select('-passwordHash')
  .populate('role');
};

const updateUserById = async (id, updates) => {
  return User.findByIdAndUpdate(
    id,
    updates,
    { new: true }
  ).populate('role');
};

const deleteUserById = async (id) => {
  return User.findByIdAndDelete(id);
};

export { createUser, findUserByEmail, verifyPassword, getAllUsers, getUserById, updateUserById, deleteUserById };