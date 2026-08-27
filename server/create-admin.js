/**
 * create-admin.js
 * One-off script to create or promote a user to admin role.
 *
 * Credentials are read from environment variables or CLI arguments —
 * NEVER hardcoded in source. This file is safe to commit.
 *
 * Usage (recommended — set vars in your shell, not in .env):
 *   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=yourpassword node create-admin.js
 *
 * Or pass as positional arguments (less secure — visible in process list):
 *   node create-admin.js you@example.com yourpassword
 *
 * Password requirements: at least 12 characters.
 * If the email already exists the account is promoted to admin.
 * If it does not exist a new admin account is created.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const readline = require('readline');
const User = require('./models/User');
const connectDB = require('./config/database');

// ── Resolve credentials ───────────────────────────────────────────────────────
// Priority: env vars > CLI positional args > interactive prompt
const envEmail    = process.env.ADMIN_EMAIL;
const envPassword = process.env.ADMIN_PASSWORD;
const argEmail    = process.argv[2];
const argPassword = process.argv[3];

// Minimum password length for admin accounts — stricter than regular users.
const MIN_PASSWORD_LENGTH = 12;

function validatePassword(pw) {
  if (!pw || pw.length < MIN_PASSWORD_LENGTH) {
    return `Admin password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  return null;
}

function validateEmail(email) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return 'A valid email address is required.';
  }
  return null;
}

// ── Interactive prompt fallback ───────────────────────────────────────────────
function prompt(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: hidden ? null : process.stdout,
    });

    if (hidden) {
      // Write the question manually so it appears even with null output
      process.stdout.write(question);
      let value = '';
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.setEncoding('utf8');
      process.stdin.on('data', function handler(char) {
        if (char === '\r' || char === '\n') {
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdin.removeListener('data', handler);
          process.stdout.write('\n');
          resolve(value);
        } else if (char === '\u0003') {
          // Ctrl+C
          process.stdout.write('\n');
          process.exit(1);
        } else if (char === '\u007F') {
          // Backspace
          value = value.slice(0, -1);
        } else {
          value += char;
        }
      });
      rl.close();
    } else {
      rl.question(question, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
    }
  });
}

// ── Main ──────────────────────────────────────────────────────────────────────
async function createAdmin() {
  try {
    await connectDB();

    let email    = envEmail    || argEmail    || '';
    let password = envPassword || argPassword || '';

    // Interactive prompts if credentials are still missing
    if (!email) {
      email = await prompt('Admin email: ');
    }
    const emailErr = validateEmail(email);
    if (emailErr) {
      console.error(`\n✗ ${emailErr}`);
      process.exit(1);
    }

    if (!password) {
      password = await prompt('Admin password (min 12 chars, input hidden): ', true);
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      console.error(`\n✗ ${pwErr}`);
      process.exit(1);
    }

    // ── Create or promote ─────────────────────────────────────
    let user = await User.findOne({ email: email.toLowerCase().trim() });

    if (user) {
      if (user.role === 'admin') {
        console.log(`\n✓ ${email} is already an admin. No changes made.`);
      } else {
        user.role = 'admin';
        // Also reset the password so it is guaranteed to be a valid bcrypt hash.
        // The pre-save hook only runs when passwordHash is modified — setting it
        // explicitly here ensures the hook fires and hashes the new value.
        user.passwordHash = password;
        await user.save();
        console.log(`\n✓ Promoted existing user ${email} to admin and set new password.`);
      }
    } else {
      user = await User.create({
        name:         'Wavelength Admin',
        username:     `admin_${Date.now()}`,
        email:        email.toLowerCase().trim(),
        passwordHash: password, // bcrypt pre-save hook hashes this
        role:         'admin',
      });
      console.log(`\n✓ Created new admin account: ${email}`);
    }

    console.log('  Role:', user.role);
    console.log('  Done. Keep these credentials secure — do not share them.\n');
    process.exit(0);
  } catch (err) {
    // Duplicate key errors produce a readable message
    if (err.code === 11000) {
      const field = Object.keys(err.keyPattern || {})[0] || 'field';
      console.error(`\n✗ An account with that ${field} already exists.`);
    } else {
      console.error('\n✗ Error:', err.message);
    }
    process.exit(1);
  }
}

createAdmin();
