const amqp = require('amqplib');

const QUEUE = 'slotrush.notifications';
const DEAD_LETTER_EXCHANGE = 'slotrush.dlx';
const DEAD_LETTER_QUEUE = 'slotrush.notifications.dlq';
let connection;
let channel;
let consumerTag;
let connecting = false;

function emitNotification(notification) {
  global.slotRushIo?.to(`user:${notification.user}`).emit('notification:new', notification);
}

async function connectQueue() {
  const url = process.env.RABBITMQ_URL;
  if (!url) return false;
  if (channel) return true;
  if (connecting) return false;
  connecting = true;
  try {
    connection = await amqp.connect(url);
    connection.on('error', (error) => console.error('RabbitMQ connection error:', error.message));
    connection.on('close', () => {
      connection = undefined;
      channel = undefined;
      consumerTag = undefined;
    });
    channel = await connection.createConfirmChannel();
    channel.on('close', () => {
      channel = undefined;
      consumerTag = undefined;
    });
    await channel.prefetch(50);
    await channel.assertExchange(DEAD_LETTER_EXCHANGE, 'direct', { durable: true });
    await channel.assertQueue(DEAD_LETTER_QUEUE, { durable: true });
    await channel.bindQueue(DEAD_LETTER_QUEUE, DEAD_LETTER_EXCHANGE, DEAD_LETTER_QUEUE);
    await channel.assertQueue(QUEUE, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': DEAD_LETTER_EXCHANGE,
        'x-dead-letter-routing-key': DEAD_LETTER_QUEUE,
      },
    });
    const result = await channel.consume(QUEUE, (message) => {
      if (!message) return;
      try {
        const notification = JSON.parse(message.content.toString('utf8'));
        if (!notification?.user || !notification?._id)
          throw new Error('Invalid notification message');
        emitNotification(notification);
        channel.ack(message);
      } catch (error) {
        console.error('Notification queue message failed:', error.message);
        channel.nack(message, false, false);
      }
    });
    consumerTag = result.consumerTag;
    connecting = false;
    return true;
  } catch (error) {
    console.error('RabbitMQ unavailable; using direct notification delivery:', error.message);
    await closeQueue();
    connecting = false;
    return false;
  }
}

async function publishNotification(notification) {
  if (!channel) return false;
  try {
    await new Promise((resolve, reject) => {
      channel.sendToQueue(
        QUEUE,
        Buffer.from(JSON.stringify(notification)),
        { persistent: true },
        (error) => {
          if (error) reject(error);
          else resolve();
        }
      );
    });
    return true;
  } catch (error) {
    console.error('Notification queue publish failed:', error.message);
    return false;
  }
}

async function closeQueue() {
  if (channel && consumerTag) {
    await channel.cancel(consumerTag).catch(() => {});
  }
  await channel?.close().catch(() => {});
  await connection?.close().catch(() => {});
  channel = undefined;
  connection = undefined;
  consumerTag = undefined;
}

function startQueueReconnect(intervalMs = 15_000) {
  const timer = setInterval(() => {
    if (!channel && process.env.RABBITMQ_URL) void connectQueue();
  }, intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = {
  closeQueue,
  connectQueue,
  emitNotification,
  publishNotification,
  startQueueReconnect,
};
