import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseScript,resolveCast,origin} from "./engine.mjs";
const cast=JSON.parse(readFileSync(new URL("cast.json",import.meta.url)));
test("plaintext with BOM and Windows endlines",()=>{
 const s=parseScript("\uFEFF旁白：開幕\r\n謝幕").scenes[0];
 assert.deepEqual(s.lines.map(l=>l.text),["開幕","謝幕"]);assert.equal(s.end,"win");
});
test("demo exposes three reachable endings; the reveal leads to the final choice",()=>{
 const game=parseScript(readFileSync(new URL("demo.txt",import.meta.url),"utf8"));
 assert.deepEqual(game.scenes[0].choices.map(c=>c.target),["ledger","pocket"]);
 assert.deepEqual(game.endings.map(s=>[s.id,s.end]),[["order","end"],["stay","end"],["dawn","win"]]);
 assert.deepEqual(game.byId.get("truth").choices.map(c=>c.target),["broadcast","stay"]);
});
test("optional expressions retain speakers; legacy scripts need no tags",()=>{
 const [talk, narration, legacy] = parseScript("角色{sad}：停一下。\n旁白{smile}：她想起來了。\n角色：我懂了。").scenes[0].lines;
 assert.deepEqual(talk, {speaker:"角色", mood:"sad", text:"停一下。"});
 assert.equal(narration.mood, "smile");
 assert.equal(legacy.mood, undefined);
 assert.throws(()=>parseScript("角色{unknown}：停一下。"), /第 1 行/);
});
test("fallthrough and a cycle with an exit",()=>{
 const game=parseScript("[a]\nx\n[b]\ny\n* loop -> a\n* finish -> c\n[c]\nz");
 assert.equal(game.byId.get("a").next,"b");assert.equal(game.byId.get("c").end,"win");
});
test("bad targets, duplicate scenes and unreachable rewards produce errors",()=>{
 assert.throws(()=>parseScript("[a]\nx\n* typo -> typo"),/第 3 行/);
 assert.throws(()=>parseScript("[a]\nx\n[a]\ny"),/重複/);
 assert.throws(()=>parseScript("[a]\nx\n* loop -> a\n[b]\ny\n@通關"),/走不到/);
});
test("use separate, catalog-derived routes for portrait and reward",()=>{
 for(const url of [origin+"/#/g/bd2/c/yuri?skin=065193",origin+"/#/v/bd2/yuri/065193/0/default"]){
  const c=resolveCast(url,cast);assert.match(c.rewardURL,/yuri\/065193\/2\/default$/);assert.notEqual(c.portraitURL,c.rewardURL);
 }
 assert.throws(()=>resolveCast("https://example.org/#/g/bd2/c/yuri?skin=065193",cast));
});

test("a costume can have a playable portrait without a reward",()=>{
 const yuri = resolveCast(origin+"/#/g/bd2/c/yuri?skin=065102",cast);
 assert.match(yuri.portraitURL,/yuri\/065102\/0\/default$/);
 assert.equal(yuri.rewardURL,null);
 assert.throws(()=>resolveCast(origin+"/#/g/bd2/c/yuri?skin=unknown",cast),/找不到/);
});
