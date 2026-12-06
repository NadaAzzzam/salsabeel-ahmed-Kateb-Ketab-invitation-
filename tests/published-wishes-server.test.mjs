import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function startServer() {
  const directory = await mkdtemp(path.join(tmpdir(), "salsabeel-wishes-"));
  const port = 39000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, ["server/server.js"], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      ADMIN_USER: "admin",
      ADMIN_PASSWORD: "secret",
      WISHES_SESSION_SECRET: "test-secret",
      WISHES_DATA_FILE: path.join(directory, "wishes.json"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("wishes server did not start")), 8000);
    child.stdout.on("data", (chunk) => {
      if (String(chunk).includes("listening")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    child.on("exit", (code) => {
      clearTimeout(timeout);
      reject(new Error(`wishes server exited with ${code}`));
    });
  });

  return {
    base: `http://127.0.0.1:${port}`,
    async stop() {
      child.kill();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

test("publishes and hides wishes through the wishes API", async () => {
  const server = await startServer();
  try {
    const created = await fetch(`${server.base}/api/wishes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestName: "سارة", message: "ألف مبروك" }),
    });
    assert.equal(created.status, 201);

    const hidden = await fetch(`${server.base}/api/wishes/published`);
    assert.equal(hidden.status, 200);
    assert.deepEqual(await hidden.json(), { wishes: [] });

    const denied = await fetch(`${server.base}/api/wishes/published`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: ["missing"], published: true }),
    });
    assert.equal(denied.status, 401);

    const login = await fetch(`${server.base}/api/wishes/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "secret" }),
    });
    const { token } = await login.json();
    const wishes = await fetch(`${server.base}/api/wishes`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const { wishes: inbox } = await wishes.json();
    assert.equal(inbox.length, 1);

    const published = await fetch(`${server.base}/api/wishes/published`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ids: [inbox[0].id], published: true }),
    });
    assert.equal(published.status, 200);

    const visible = await fetch(`${server.base}/api/wishes/published`);
    const body = await visible.json();
    assert.equal(body.wishes.length, 1);
    assert.equal(body.wishes[0].id, inbox[0].id);
    assert.equal(body.wishes[0].published, true);
    assert.equal(body.wishes[0].message, "ألف مبروك");

    const preflight = await fetch(`${server.base}/api/wishes/published`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://nadaazzzam.github.io",
        "Access-Control-Request-Method": "PATCH",
      },
    });
    assert.equal(preflight.status, 204);
    assert.match(preflight.headers.get("access-control-allow-methods"), /PATCH/);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "https://nadaazzzam.github.io");

    const unpublished = await fetch(`${server.base}/api/wishes/published`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ids: [inbox[0].id], published: false }),
    });
    assert.equal(unpublished.status, 200);
    assert.deepEqual(await (await fetch(`${server.base}/api/wishes/published`)).json(), { wishes: [] });
  } finally {
    await server.stop();
  }
});

test("saves named and anonymous attendance replies and restricts the list to admins", async () => {
  const server = await startServer();
  try {
    const endpoint = `${server.base}/api/wishes/attendance`;
    const post = (url, body) => fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const attending = randomUUID();
    const declined = randomUUID();
    const maybe = randomUUID();

    const submissions = await Promise.all([
      post(endpoint, { id: attending, status: "attending", guestName: "  سارة  " }),
      post(endpoint, { id: declined, status: "declined" }),
      post(endpoint, { id: maybe, status: "maybe", guestName: "منى" }),
    ]);
    assert.deepEqual(submissions.map(({ status }) => status), [201, 201, 201]);
    assert.equal((await post(endpoint, { id: randomUUID(), status: "invalid" })).status, 400);
    assert.equal((await fetch(endpoint)).status, 401);
    assert.equal((await fetch(endpoint, { headers: { Authorization: "Bearer invalid" } })).status, 401);

    const login = await post(`${server.base}/api/wishes/login`, { username: "admin", password: "secret" });
    const { token } = await login.json();
    const headers = { Authorization: `Bearer ${token}` };
    const initial = await fetch(endpoint, { headers });
    assert.equal(initial.headers.get("cache-control"), "no-store");
    assert.deepEqual((await initial.json()).replies.map(({ status }) => status).sort(), ["attending", "declined", "maybe"]);

    assert.equal((await post(endpoint, { id: maybe, status: "attending", guestName: " " })).status, 201);
    assert.equal((await post(endpoint, { id: maybe, status: "attending", guestName: " " })).status, 201);

    const updated = await fetch(endpoint, { headers });
    const { replies } = await updated.json();
    assert.equal(replies.length, 3);
    assert.deepEqual(
      replies.map(({ id, status, guestName }) => ({ id, status, guestName })).sort((a, b) => a.id.localeCompare(b.id)),
      [
        { id: attending, status: "attending", guestName: "سارة" },
        { id: declined, status: "declined", guestName: null },
        { id: maybe, status: "attending", guestName: null },
      ].sort((a, b) => a.id.localeCompare(b.id)),
    );
    const removed = await fetch(endpoint, {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: declined }),
    });
    assert.equal(removed.status, 200);
    assert.deepEqual(await removed.json(), { deleted: true });
    const afterDelete = await (await fetch(endpoint, { headers })).json();
    assert.equal(afterDelete.replies.length, 2);
    assert.equal(afterDelete.replies.some(({ id }) => id === declined), false);

    assert.equal((await fetch(endpoint, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: attending }),
    })).status, 401);
    assert.equal((await fetch(endpoint, {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: "not-a-uuid" }),
    })).status, 400);
    assert.equal((await fetch(endpoint, {
      method: "DELETE",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ id: declined }),
    })).status, 404);
    assert.equal((await (await fetch(endpoint, { headers })).json()).replies.length, 2);

    assert.deepEqual(await (await fetch(`${server.base}/api/wishes`, { headers })).json(), { wishes: [] });
    assert.deepEqual(await (await fetch(`${server.base}/api/wishes/published`)).json(), { wishes: [] });

    const wishEndpoint = `${server.base}/api/wishes`;
    const wish = { guestName: "سارة", message: "ألف مبروك", requestId: randomUUID() };
    const sends = await Promise.all([post(wishEndpoint, wish), post(wishEndpoint, wish)]);
    assert.deepEqual(sends.map(({ status }) => status), [201, 201]);
    const { wishes } = await (await fetch(wishEndpoint, { headers })).json();
    assert.equal(wishes.length, 1);
    assert.equal(wishes[0].message, wish.message);
    assert.equal(wishes[0].guestName, replies.find(({ id }) => id === attending).guestName);
  } finally {
    await server.stop();
  }
});
