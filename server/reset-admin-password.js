/**
 * reset-admin-password.js
 * Safely resets the password for an existing admin account.
 *
 * This script directly sets the passwordHash field (triggering the bcrypt
 * pre-save hook) so the new password is properly hashed before storage.
 *
 * Usage:
 *   node reset-admin-password.js admin@wavelength.com "NewSecurePassword123!"
 *
 * Or via environment variables:
 *   ADMIN_EMAIL=admin@wavelength.com ADMIN_PASSWORD="NewSecurePassword123!" node reset-admin-password.js
 *
 * Password requirements: at least 12 characters.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const connectDB = require('./config/database');

const MIN_PASSWORD_LENGTH = 12;

async function resetAdminPassword() {
  const email    = process.env.ADMIN_EMAIL    || process.argv[2];
  const password = process.env.ADMIN_PASSWORD || process.argv[3];

  if (!email || !password) {
    console.error('\n✗ Usage: node reset-admin-password.js <email> <newPassword>');
    console.error('  Or set ADMIN_EMAIL and ADMIN_PASSWORD environment variables.');
    process.exit(1);
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(`\n✗ Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
    process.exit(1);
  }

  try {
    await connectDB();

    // Fetch the admin account with passwordHash included
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');

    if (!user) {
      console.error(`\n✗ No account found for: ${email}`);
      process.exit(1);
    }

    if (user.role !== 'admin') {
      console.error(`\n✗ Account ${email} exists but is not an admin (role: ${user.role}).`);
      console.error('  Use create-admin.js to promote an account to admin first.');
      process.exit(1);
    }

    // Setting passwordHash directly marks the field as modified,
    // which triggers the bcrypt pre-save hook to hash it properly.
    user.passwordHash = password;
    await user.save();

    console.log(`\n✓ Password reset successfully for admin: ${email}`);
    console.log('  The new password has been bcrypt-hashed (cost factor 12) and stored.');
    console.log('  You can now log in via the admin portal.\n');
    process.exit(0);

  } catch (err) {
    console.error('\n✗ Error:', err.message);
    process.exit(1);
  }
}

resetAdminPassword();
