import { signupService, loginService, logoutService, demoLoginService, deleteAccountService } from '../services/auth.service.js';

export const signup = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email and password are required.' });
    }
    const user = await signupService({ name, email, password }, res);
    res.status(201).json({ success: true, message: 'Account created successfully', data: user });
  } catch (err) {
    next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }
    const user = await loginService({ email, password }, res);
    res.status(200).json({ success: true, message: 'Logged in successfully', data: user });
  } catch (err) {
    next(err);
  }
};

export const demoLogin = async (req, res, next) => {
  try {
    const user = await demoLoginService(res);
    res.status(200).json({ success: true, message: 'Signed in to the demo', data: user });
  } catch (err) {
    next(err);
  }
};

export const logout = (req, res, next) => {
  try {
    logoutService(res);
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

export const getMe = (req, res) => {
  res.status(200).json({ success: true, data: req.user });
};

export const deleteAccount = async (req, res, next) => {
  try {
    await deleteAccountService(req.user._id, req.body?.password, res);
    res.status(200).json({ success: true, message: 'Account deleted' });
  } catch (err) {
    next(err);
  }
};
