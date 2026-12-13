/**
 * The demo account is shared by everyone who presses "Try the demo", so it
 * can read but never create, change or delete anything.
 */
export const blockDemoWrites = (req, res, next) => {
  if (req.user?.isDemo) {
    return res.status(403).json({ success: false, message: 'The demo account is read-only. Sign up to create your own links.' });
  }
  return next();
};
