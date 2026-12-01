import trips from './seeds/trips.json' with { type: 'json' };
import schedules from './seeds/schedules.json' with { type: 'json' };
import stations from './seeds/stations.json' with { type: 'json' };
import ticketClasses from './seeds/ticket-classes.json' with { type: 'json' };
import trains from './seeds/trains.json' with { type: 'json' };

const starterCollections = [
  ['trips', trips],
  ['schedules', schedules],
  ['stations', stations],
  ['ticketClasses', ticketClasses],
  ['trains', trains]
];

const standardRoles = ['customer', 'admin'];

const initializeDatabase = async (db) => {
  if (!db) {
    throw new Error('A database connection is required to initialize data.');
  }

  for (const [collectionName, documents] of starterCollections) {
    const collection = db.collection(collectionName);
    await collection.bulkWrite(documents.map((document) => {
      const key = document.id !== undefined
        ? { id: document.id }
        : document.class !== undefined
          ? { class: document.class }
          : null;

      if (!key) {
        throw new Error(`Seed document in ${collectionName} has no stable key.`);
      }

      return {
        updateOne: {
          filter: key,
          update: { $setOnInsert: document },
          upsert: true
        }
      };
    }));
  }

  const roles = db.collection('roles');
  for (const name of standardRoles) {
    await roles.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }

  const confirmations = db.collection('confirmations');
  await confirmations.createIndex({ id: 1 }, { unique: true });
};

export { initializeDatabase, starterCollections, standardRoles };
