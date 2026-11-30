// Extends app.json. EXPO_BASE_URL lets the web build be served from a sub-path
// (GitHub Pages: https://<user>.github.io/<repo>/).
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
