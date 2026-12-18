import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");

function functionSource(name) {
    const start = source.indexOf(`function ${name}(`);
    assert.notEqual(start, -1, name);
    const end = source.indexOf("\nfunction ", start + 1);
    return source.slice(start, end === -1 ? source.length : end);
}

const { resolveNotHittable } = runInNewContext([
    functionSource("resolveNotHittable"),
    "({ resolveNotHittable })"
].join("\n"), {});

describe("hit-test opt-in", () => {
    it("lets an explicit notHittable:false override a no-hit default", () => {
        assert.equal(resolveNotHittable({ notHittable: false }, true), false);
    });

    it("keeps default non-hittable types out of hit tests", () => {
        assert.equal(resolveNotHittable({}, true), true);
        assert.equal(resolveNotHittable({ notHittable: true }, false), true);
        assert.equal(resolveNotHittable({ notHittable: undefined }, true), true);
    });

    it("leaves ordinary objects hittable by default", () => {
        assert.equal(resolveNotHittable({}, false), false);
    });
});
