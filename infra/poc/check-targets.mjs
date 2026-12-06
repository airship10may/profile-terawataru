import assert from "node:assert/strict";
import { target } from "./targets.mjs";
assert.equal(target("staging"), "atelier-poc-staging");
assert.equal(target("prod"), "atelier-poc-production");
assert.notEqual(target("staging"), target("prod"));
for (const invalid of [undefined, "", "production", "development", "main", "__proto__"]) assert.throws(() => target(invalid));
console.log("target guard PASS");
