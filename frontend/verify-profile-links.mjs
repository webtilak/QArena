import assert from "node:assert/strict"
import { cleanLink } from "./src/features/profileTools.ts"

const github = "https://github.com/webtilak"
assert.equal(cleanLink("", "github"), "")
assert.equal(cleanLink(github, "github"), github)
assert.equal(cleanLink(" https://www.github.com/webtilak/ ", "github"), github)
for (const url of [github + "/QArena", github + "/QArena/", "https://github.com/",
  "https://github.com.example.org/user", "http://github.com/user", github + "?tab=stars"]) {
  assert.throws(() => cleanLink(url, "github"), /GitHub profile URL/, url)
}
assert.equal(cleanLink("https://linkedin.com/in/test/", "linkedin"), "https://www.linkedin.com/in/test")
assert.throws(() => cleanLink("https://linkedin.com/company/test", "linkedin"))
console.log("11 profile URL checks passed")
