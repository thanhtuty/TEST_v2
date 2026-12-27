import mongoose from 'mongoose';

export const getHealth = (req, res) => {
  res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
};

export const getReadiness = (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ready' : 'not_ready',
    database: connected ? 'connected' : 'disconnected',
  });
};
