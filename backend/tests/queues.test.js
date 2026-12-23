const queue = require('../src/queues');

describe('notification queue', () => {
  afterEach(() => {
    delete process.env.RABBITMQ_URL;
    delete global.slotRushIo;
  });

  test('falls back cleanly when RabbitMQ is not configured', async () => {
    delete process.env.RABBITMQ_URL;
    await expect(queue.connectQueue()).resolves.toBe(false);
    await expect(queue.publishNotification({ _id: 'notification-id' })).resolves.toBe(false);
  });

  test('delivers fallback notifications only to the user room', () => {
    const emit = jest.fn();
    global.slotRushIo = { to: jest.fn(() => ({ emit })) };
    const notification = { _id: 'notification-id', user: 'user-id' };

    queue.emitNotification(notification);

    expect(global.slotRushIo.to).toHaveBeenCalledWith('user:user-id');
    expect(emit).toHaveBeenCalledWith('notification:new', notification);
  });
});
