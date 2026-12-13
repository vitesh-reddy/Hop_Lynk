/**
 * Builds a link to a page of the React app, such as /link-not-found.
 * With CLIENT_URL unset the path stays relative, which suits a deployment
 * where the API and the app share one origin.
 * @param {string} pagePath
 * @returns {string}
 */
export const buildClientUrl = (pagePath) => {
  const clientUrl = process.env.CLIENT_URL || '';
  return clientUrl ? `${clientUrl}${pagePath}` : pagePath;
};
