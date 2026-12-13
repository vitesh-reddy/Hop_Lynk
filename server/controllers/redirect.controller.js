import { resolveRedirect, unlockLink } from '../services/redirect.service.js';
import { recordClick } from '../services/click.service.js';
import { buildClickEvent } from '../middleware/track.middleware.js';
import { buildClientUrl } from '../utils/clientUrl.js';

export const redirect = async (req, res, next) => {
  try {
    const { shortCode } = req.params;
    const result = await resolveRedirect(shortCode);

    if (result.outcome === 'not-found') return res.redirect(302, buildClientUrl('/link-not-found'));
    if (result.outcome === 'expired') return res.redirect(302, buildClientUrl('/link-expired'));
    if (result.outcome === 'locked') return res.redirect(302, buildClientUrl(`/unlock/${encodeURIComponent(shortCode)}`));

    // Redirect user immediately, then queue the click
    res.redirect(302, result.link.originalUrl);
    recordClick({ ...buildClickEvent(req, result.link.id), counted: Boolean(result.counted) });
  } catch (err) {
    next(err);
  }
};

export const unlock = async (req, res, next) => {
  try {
    const { link, counted } = await unlockLink(req.params.shortCode, req.body?.password);
    res.status(200).json({ success: true, data: { originalUrl: link.originalUrl } });
    recordClick({ ...buildClickEvent(req, link.id), counted });
  } catch (err) {
    next(err);
  }
};
