import test from "node:test";
import assert from "node:assert/strict";
import { validateEnquiryInput } from "../lib/security/enquiry-validation.ts";
test("normalizes a valid enquiry", () => {
 const result = validateEnquiryInput({ slug: " My-Shop ", name: " A Buyer ", contact: " buyer@example.com ", message: " Is this available? " });
 assert.equal(result.ok, true);
 if (result.ok) assert.deepEqual(result.value, { slug: "my-shop", name: "A Buyer", contact: "buyer@example.com", message: "Is this available?" });
});
test("rejects malformed slugs, short names, newline contacts and long messages", () => {
 assert.equal(validateEnquiryInput({ slug: "../admin", name: "Buyer", contact: "12345", message: "Hello there" }).ok, false);
 assert.equal(validateEnquiryInput({ slug: "shop", name: "B", contact: "12345", message: "Hello there" }).ok, false);
 assert.equal(validateEnquiryInput({ slug: "shop", name: "Buyer", contact: "12345\nInjected", message: "Hello there" }).ok, false);
 assert.equal(validateEnquiryInput({ slug: "shop", name: "Buyer", contact: "12345", message: "x".repeat(2001) }).ok, false);
});