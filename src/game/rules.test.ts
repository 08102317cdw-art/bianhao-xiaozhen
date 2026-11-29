import { describe, expect, it } from "vitest";
import { ROLE_ORDER, roleDef } from "./roles.ts";
import { rulesCorpus } from "./rules.ts";

describe("rules stay aligned with the roles", () => {
  it("mentions the public contract", () => {
    const text = rulesCorpus();
    for (const phrase of ["处刑", "问询", "教父", "房东", "清洁工", "败"]) {
      expect(text).toContain(phrase);
    }
  });

  it("gives every role a testimony format", () => {
    for (const id of ROLE_ORDER) {
      const role = roleDef(id);
      expect(role.name.length).toBeGreaterThan(1);
      expect(role.blurb.length).toBeGreaterThan(8);
      expect(role.testimony.length).toBeGreaterThan(4);
      expect(role.fake.length).toBeGreaterThan(4);
    }
  });
});
