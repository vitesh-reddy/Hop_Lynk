import User from '../models/User.model.js';
import Url from '../models/Url.model.js';
import { generateToken } from '../utils/generateToken.js';
import { AppError } from '../middleware/error.middleware.js';
import { deleteLinksData } from './url.service.js';

const toUserSummary = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  isDemo: user.isDemo,
  createdAt: user.createdAt,
});

export const signupService = async ({ name, email, password }, res) => {
  const existingUser = await User.findOne({ email });
  if (existingUser) throw new AppError('Email already in use', 409);

  const user = await User.create({ name, email, password });
  generateToken(user._id, res);

  return toUserSummary(user);
};

export const loginService = async ({ email, password }, res) => {
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401);
  }

  generateToken(user._id, res);

  return toUserSummary(user);
};

/**
 * Signs into the shared, read-only demo account that `npm run seed` creates.
 * Only available when DEMO_EMAIL is set.
 */
export const demoLoginService = async (res) => {
  const email = process.env.DEMO_EMAIL;
  const user = email ? await User.findOne({ email, isDemo: true }) : null;
  if (!user) throw new AppError('The demo is not available.', 404);

  generateToken(user._id, res);

  return toUserSummary(user);
};

export const logoutService = (res) => {
  res.cookie('token', '', {
    httpOnly: true,
    expires: new Date(0),
    path: '/',
  });
};

/**
 * Deletes the account, its links and everything recorded about them.
 * The password is asked for again so a stolen session can't do it alone.
 */
export const deleteAccountService = async (userId, password, res) => {
  const user = await User.findById(userId).select('+password');
  if (!user || !(await user.comparePassword(String(password || '')))) {
    throw new AppError('Password is incorrect', 401);
  }

  const urls = await Url.find({ userId }).select('_id shortCode').lean();
  await deleteLinksData(urls);
  await User.deleteOne({ _id: userId });
  logoutService(res);
};
