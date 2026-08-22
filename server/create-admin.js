const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const User = require('./models/User');
const connectDB = require('./config/database');

async function createAdmin() {
  try {
    await connectDB();
    
    const email = 'admin@wavelength.com';
    const password = 'adminpassword123';
    
    let user = await User.findOne({ email });
    
    if (user) {
      user.role = 'admin';
      await user.save();
      console.log(`Updated existing user ${email} to admin.`);
    } else {
      user = await User.create({
        name: 'Wavelength Admin',
        username: 'admin',
        email: email,
        passwordHash: password, // Pre-save hook will hash this
        role: 'admin'
      });
      console.log(`Created new admin user: ${email}`);
    }
    
    console.log(`Email: ${email}`);
    console.log(`Password: ${password}`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

createAdmin();
