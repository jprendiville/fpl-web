import test from "node:test";
import assert from "node:assert/strict";
import {allowed, assign, balance, initial, replace, score, swap} from "../src/pages/managers/planner.ts";

const roles = [1,2,2,2,3,3,3,3,4,4,4,1,2,2,3];
const picks = roles.map((_, i) => ({element: i + 1, is_captain: i === 8, is_vice_captain: i === 4}));
const original = initial(picks);
const market = Object.fromEntries([...roles,2,3,3].map((position, i) => [i+1, {
    id: i+1, position, team: Math.floor(i / 3), now_cost: 50, prediction: 3, ep_next: 2,
}]));

test("only starters score, captain doubles and the hit is deducted once", () => {
    assert.equal(score(original, market, "prediction", 4), 32);
    assert.equal(score(original, market, "ep_next"), 24);
    const missing = {...market, 1: {...market[1], prediction: null}};
    assert.equal(score(original, missing, "prediction"), null);
    assert.equal(score(original, missing, "ep_next"), 24);
});

test("rejects illegal formations and allows a legal bench swap without a transfer", () => {
    assert.equal(swap(original, 1, 14, market), null);
    assert.equal(swap(original, 0, 12, market), null);
    const next = swap(original, 8, 12, market);
    assert.equal(next.captain, 12);
    assert.equal(balance(original, next, market, 5, {}).transfers, 0);
    assert.equal(assign(next, "captain", 4).vice, 12);
    assert.equal(swap(original, 0, 11, market).order[0], 11);
});

test("replacements enforce position, ownership and club cap after removal", () => {
    assert.equal(allowed(original, 1, market[3], market), false);
    assert.equal(allowed(original, 1, market[17], market), false);
    assert.equal(allowed(original, 1, {...market[16], team: 1}, market), false);
    assert.equal(allowed(original, 1, {...market[16], team: 0}, market), true);
});

test("a later sale can fund a previously unaffordable purchase", () => {
    const prices = {...market, 16: {...market[16], now_cost: 60}, 17: {...market[17], now_cost: 40}};
    assert.ok(allowed(original, 1, prices[16], prices));
    const expensive = replace(original, 1, 16);
    assert.equal(balance(original, expensive, prices, 0, {}).remaining, -10);
    assert.ok(allowed(expensive, 4, prices[17], prices));
    const funded = replace(expensive, 4, 17);
    assert.deepEqual(balance(original, funded, prices, 0, {}), {transfers: 2, remaining: 0});
});

test("uses selling prices and counts final purchases, not repeated draft edits", () => {
    const sales = {5: 46};
    const plan = replace(original, 4, 17);
    assert.deepEqual(balance(original, plan, market, 4, sales), {transfers: 1, remaining: 0});
    assert.deepEqual(balance(original, replace(plan, 4, 18), market, 3, sales), {transfers: 1, remaining: -1});
    assert.deepEqual(balance(original, replace(plan, 4, 5), market, 4, sales), {transfers: 0, remaining: 4});
});
