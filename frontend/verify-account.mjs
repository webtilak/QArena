import assert from "node:assert/strict"
import { checkForm, displayName, authMessage } from "./src/features/account.ts"
assert.ok(checkForm(" ","abcdefgh","abcdefgh",true))
assert.ok(checkForm("a".repeat(61),"abcdefgh","abcdefgh",true))
assert.ok(checkForm("QA","1234567","1234567",true))
assert.ok(checkForm("QA","12345678","12345679",true))
assert.equal(checkForm("QA","12345678","12345678",true),"")
assert.equal(checkForm("","pass","",false),"")
assert.equal(displayName({}),"QA tester")
assert.equal(displayName("  Sam  "),"Sam")
assert.match(authMessage("email_not_confirmed"),/Confirm/)
assert.match(authMessage("invalid_credentials"),/password/)
console.log("10 account helper checks passed")
