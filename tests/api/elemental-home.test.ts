import { expect, test } from "vitest";
import { apiHarness } from "./support.js";

test("A burrow's home survives a reload and follows members into each feast", async () => {
  const { api, connect, openFeastFixture, close } = await apiHarness();
  try {
    const { headers, account } = await connect();
    const member = await connect(2);
    const created = await api({
      method: "POST",
      path: "/api/burrows",
      headers,
      body: { name: "Orchard", home: "earth" },
    });
    expect(created.status).toBe(201);
    expect(created.body.home).toBe("earth");
    const id = String(created.body.id);
    const path = "/api/burrows/" + id;
    await api({
      method: "POST",
      path: path + "/members",
      headers,
      body: { address: member.account.address },
    });
    await api({ method: "POST", path: path + "/join", headers: member.headers });
    for (const actor of [headers, member.headers]) {
      expect((await api({ method: "GET", path, headers: actor })).body.home).toBe("earth");
    }
    for (let n = 0; n < 2; n++) {
      const feast = await openFeastFixture(id, account.address);
      const view = await api({
        method: "GET",
        path: "/api/feasts/" + feast,
        headers: member.headers,
      });
      expect(view.body.home).toBe("earth");
      const invite = await api({ method: "GET", path: "/api/feasts/" + feast });
      expect(invite.body.home).toBe("earth");
      expect(invite.body).not.toHaveProperty("participants");
    }
  } finally {
    await close();
  }
});

test("Burrow creation accepts only the four homes and keeps legacy requests unassigned", async () => {
  const { api, connect, close } = await apiHarness();
  try {
    const { headers } = await connect();
    const create = (body: Record<string, unknown>) =>
      api({ method: "POST", path: "/api/burrows", headers, body });
    for (const home of ["water", "earth", "fire", "air"]) {
      const created = await create({ name: "Orchard", home });
      expect(created.body.home).toBe(home);
    }
    for (const home of ["forest", "", null, ["earth"], 3]) {
      const invalid = await create({ name: "Orchard", home });
      expect(invalid).toMatchObject({ status: 400, body: { error: "burrow.home.invalid" } });
    }
    const legacy = await create({ name: "Oak" });
    const path = "/api/burrows/" + legacy.body.id;
    expect((await api({ method: "GET", path, headers })).body.home).toBeNull();
  } finally {
    await close();
  }
});

test("Only an active burrow creator can change the home, including for a feast already open", async () => {
  const { api, connect, openFeastFixture, close } = await apiHarness();
  try {
    const creator = await connect(),
      member = await connect(2);
    const { headers } = creator;
    const { body } = await api({
      method: "POST",
      path: "/api/burrows",
      headers,
      body: { name: "Old Oak" },
    });
    const path = "/api/burrows/" + body.id;
    await api({
      method: "POST",
      path: path + "/members",
      headers,
      body: { address: member.account.address },
    });
    await api({ method: "POST", path: path + "/join", headers: member.headers });
    const feast = await openFeastFixture(String(body.id), member.account.address);
    const change = (actor: typeof headers, home: unknown) =>
      api({ method: "PUT", path, headers: actor, body: { home } });
    const read = async () =>
      (await api({ method: "GET", path, headers: member.headers })).body.home;
    expect(await read()).toBeNull();
    expect(await change(member.headers, "fire")).toMatchObject({
      status: 403,
      body: { error: "burrow.home.authority" },
    });
    expect(await read()).toBeNull();
    expect((await change(headers, "water")).status).toBe(200);
    expect(await read()).toBe("water");
    for (const bad of [null, "", undefined, ["air"], "wind"]) {
      expect(await change(headers, bad)).toMatchObject({
        status: 400,
        body: { error: "burrow.home.invalid" },
      });
    }
    expect(await read()).toBe("water");
    expect((await change(headers, "air")).status).toBe(200);
    expect(
      (await api({ method: "GET", path: "/api/feasts/" + feast, headers: member.headers })).body
        .home
    ).toBe("air");
    expect((await api({ method: "POST", path: path + "/leave", headers })).status).toBe(200);
    expect((await change(headers, "earth")).status).toBe(403);
    expect(await read()).toBe("air");
  } finally {
    await close();
  }
});
