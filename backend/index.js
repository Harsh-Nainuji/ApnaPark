const fs = require('fs');
const path = require('path');

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// Create write stream for logs
const logStream = fs.createWriteStream(path.join(logsDir, 'app.log'), { flags: 'a' });

// Override console.log and console.error to also write to file
const originalLog = console.log;
const originalError = console.error;

console.log = (...args) => {
  originalLog.apply(console, args);
  logStream.write(new Date().toISOString() + ' - LOG: ' + args.join(' ') + '\n');
};

console.error = (...args) => {
  originalError.apply(console, args);
  logStream.write(new Date().toISOString() + ' - ERROR: ' + args.join(' ') + '\n');
};

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log(err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/parking', require('./routes/parking'));
app.use('/api/booking', require('./routes/booking'));
app.use('/api/owner', require('./routes/owner'));
// New Routes
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/updates', require('./routes/updates'));

// Basic route
app.get('/', (req, res) => res.send('ApnaPark Backend'));

const PORT = process.env.PORT || 5000;
app.listen(5000, '0.0.0.0', () => {
  console.log('Server running on port 5000');
});
