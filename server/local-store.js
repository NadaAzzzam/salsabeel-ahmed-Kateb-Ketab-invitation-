import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

async function readSavedEntries(file) {
  const parsed = JSON.parse(await readFile(file, "utf8"));
  return Array.isArray(parsed) ? parsed : [];
}

async function readEntries(file) {
  try {
    return await readSavedEntries(file);
  } catch (error) {
    if (!(error && error.code === "ENOENT")) throw error;
    if (!file.endsWith(".store")) return [];
    try {
      return await readSavedEntries(`${file.slice(0, -".store".length)}.json`);
    } catch (legacyError) {
      if (legacyError && legacyError.code === "ENOENT") return [];
      throw legacyError;
    }
  }
}

async function writeEntries(file, entries) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  await writeFile(temporary, JSON.stringify(entries, null, 2));
  await rename(temporary, file);
}

export function localStore(files) {
  let writes = Promise.resolve();

  return {
    read: (name) => readEntries(files[name]),
    update(name, mutate) {
      const file = files[name];
      const operation = writes.then(async () => {
        const { entries, value } = mutate(await readEntries(file));
        if (entries !== undefined) await writeEntries(file, entries);
        return value;
      });
      writes = operation.catch(() => {});
      return operation;
    },
  };
}
