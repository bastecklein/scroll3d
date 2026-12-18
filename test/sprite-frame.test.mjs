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

const { applySpriteFrameToTexture, normalizeSpriteFrame } = runInNewContext([
    functionSource("applySpriteFrameToTexture"),
    functionSource("normalizeSpriteFrame"),
    "({ applySpriteFrameToTexture, normalizeSpriteFrame })"
].join("\n"), {});

function textureStub() {
    return {
        repeat: { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } },
        offset: { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; } }
    };
}

describe("sprite sheet frames", () => {
    it("walks a horizontal strip left to right with no vertical offset", () => {
        const first = textureStub();
        const last = textureStub();

        applySpriteFrameToTexture(first, 24, 1, 0);
        applySpriteFrameToTexture(last, 24, 1, 23);

        assert.equal(first.repeat.x, 1 / 24);
        assert.equal(first.repeat.y, 1);
        assert.equal(first.offset.x, 0);
        assert.equal(first.offset.y, 0);

        assert.equal(last.offset.x, 23 / 24);
        assert.equal(last.offset.y, 0);
    });

    it("maps row-major frames with row 0 at the top of the image", () => {
        const topLeft = textureStub();
        const bottomRight = textureStub();

        applySpriteFrameToTexture(topLeft, 4, 2, 0);
        applySpriteFrameToTexture(bottomRight, 4, 2, 7);

        assert.equal(topLeft.repeat.x, 0.25);
        assert.equal(topLeft.repeat.y, 0.5);
        assert.equal(topLeft.offset.x, 0);
        assert.equal(topLeft.offset.y, 0.5);

        assert.equal(bottomRight.offset.x, 0.75);
        assert.equal(bottomRight.offset.y, 0);
    });

    it("wraps frame indices within the sheet", () => {
        const object = { frameColumns: 4, frameRows: 2 };

        assert.equal(normalizeSpriteFrame(object, 0), 0);
        assert.equal(normalizeSpriteFrame(object, 7), 7);
        assert.equal(normalizeSpriteFrame(object, 8), 0);
        assert.equal(normalizeSpriteFrame(object, -1), 7);
        assert.equal(normalizeSpriteFrame(object, 9), 1);
    });
});
