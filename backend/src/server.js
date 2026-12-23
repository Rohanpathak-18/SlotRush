require('dotenv').config();

const app = require('./app');

const port = Number(process.env.PORT) || 5000;
const server = app.listen(port, () => {
  console.log(`SlotRush API listening on port ${port}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
