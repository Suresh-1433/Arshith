const nodemailer = require('nodemailer');

const sendAdminNotification = async (newUser, plainPassword) => {
  try {
    // Make sure we have the required environment variables
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS || !process.env.ADMIN_EMAIL) {
      console.warn("Email credentials not set. Skipping admin email notification.");
      return;
    }

    // Configure the email service with reliable SMTP settings
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true, // use SSL
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    // Setup the email content
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: process.env.ADMIN_EMAIL,
      subject: 'New User Registration - Broadcast Platform',
      html: `
        <h2>New User Alert</h2>
        <p>A new user has just registered on the Broadcast Platform.</p>
        <ul>
          <li><strong>Username:</strong> ${newUser.username}</li>
          <li><strong>Role:</strong> ${newUser.role}</li>
          <li><strong>Password:</strong> ${plainPassword || 'Hidden'}</li>
          <li><strong>Time:</strong> ${new Date().toLocaleString()}</li>
        </ul>
        <p>Login to the <a href="http://localhost:5173/admin">Admin Dashboard</a> to manage them.</p>
      `
    };

    // Send the email
    await transporter.sendMail(mailOptions);
    console.log(`Admin email notification sent for new user: ${newUser.username}`);

  } catch (error) {
    console.error("Error sending admin email notification:", error.message);
  }
};

module.exports = { sendAdminNotification };
