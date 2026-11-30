const {getDefaultConfig} = require('expo/metro-config');
const searchPlaces = require('./server/places.cjs');

const config = getDefaultConfig(__dirname);
const enhance = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const original = enhance ? enhance(middleware, server) : middleware;
  return (req, res, next) => searchPlaces(req, res, () => original(req, res, next));
};
module.exports = config;
