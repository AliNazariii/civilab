function openStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("civilab-worlds", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("worlds", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function request(mode, operation) {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("worlds", mode),
        req = operation(tx.objectStore("worlds"));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const saveWorld = (world) =>
  request("readwrite", (s) =>
    s.put({
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      seed: world.seed,
      day: world.day,
      population: world.citizens.length,
      world,
    }),
  );
export const readWorld = (id) => request("readonly", (s) => s.get(id));
export async function savedWorlds() {
  const db = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("worlds"),
        req = tx.objectStore("worlds").openCursor(),
        rows = [];
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const { id, date, seed, day, population } = cursor.value;
          rows.push({ id, date, seed, day, population });
          cursor.continue();
        }
      };
      tx.oncomplete = () =>
        resolve(rows.sort((a, b) => b.date.localeCompare(a.date)));
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
