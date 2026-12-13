import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;

// One in-memory MongoDB for the whole run. Each test file uses its own database on it.
export async function setup({ provide }) {
  mongo = await MongoMemoryServer.create({ instance: { ip: '127.0.0.1' } });
  provide('mongoUri', mongo.getUri());
}

export async function teardown() {
  await mongo?.stop();
}
