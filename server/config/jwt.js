// config/jwt.js
// JWT sign / verify utilities.

const jwt = require('jsonwebtoken');

const getSecret = () => {
  return process.env.JWT_SECRET || 'wavelength_jwt_secret_key_2026_igcse';
};

/**
 * Sign a JWT for a user.
 * @param {object} payload - Data to embed (e.g. { id, role })
 * @returns {string} Signed JWT
 */
const signToken = (payload) => {
  return jwt.sign(payload, getSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

/**
 * Verify and decode a JWT.
 * @param {string} token
 * @returns {object} Decoded payload
 * @throws If token is invalid or expired
 */
const verifyToken = (token) => {
  return jwt.verify(token, getSecret());
};

module.exports = { signToken, verifyToken };
