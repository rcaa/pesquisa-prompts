/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
// Acceptance tests for the Bank Accounts feature

describe("Bank Accounts", () => {
  const username = "user1";
  const password = Cypress.env("defaultPassword") || "password";

  beforeEach(() => {
    // Seed the database with test data
    cy.task("db:seed");

    // Log in as a known user
    cy.login(username, password);

    // Stub the API calls that the UI will make
    cy.server();
    cy.route("GET", "/bankAccounts").as("fetchAccounts");
    cy.route("POST", "/bankAccounts").as("createAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteAccount");

    // Visit the bank accounts page
    cy.visit("/bankaccounts");
    cy.wait("@fetchAccounts");
  });

  it("shows a list of bank accounts for the logged‑in user", () => {
    // The list should contain at least one item
    cy.getBySel("bankaccount-list")
      .find("[data-test^=bankaccount-list-item-]")
      .should("have.length.greaterThan", 0);

    // Each item should display the bank name
    cy.getBySel("bankaccount-list")
      .find("[data-test^=bankaccount-list-item-]")
      .first()
      .find("[data-test^=bankaccount-bankName-input]")
      .should("exist");
  });

  it("creates a new bank account and shows it in the list", () => {
    // Open the create form
    cy.getBySel("bankaccount-new").click();

    // Fill in the form
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("9876543210");

    // Submit the form
    cy.getBySel("bankaccount-submit").click();

    // Wait for the POST request and verify success
    cy.wait("@createAccount").its("status").should("eq", 200);

    // The new account should appear in the list
    cy.getBySel("bankaccount-list")
      .find("[data-test^=bankaccount-list-item-]")
      .should("contain.text", "First National Bank");
  });

  it("validates the bank account form and disables submission when required fields are missing", () => {
    // Open the create form
    cy.getBySel("bankaccount-new").click();

    // Leave all fields empty and attempt to submit
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fill only the bank name
    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fill a valid routing number
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fill a valid account number
    cy.getBySel("bankaccount-accountNumber-input").type("9876543210");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("soft‑deletes a bank account and updates the UI accordingly", () => {
    // Find the first account that is not already deleted
    cy.getBySel("bankaccount-list")
      .find("[data-test^=bankaccount-list-item-]")
      .first()
      .as("firstAccount");

    // Ensure the delete button is present
    cy.get("@firstAccount")
      .find("[data-test=bankaccount-delete]")
      .should("exist")
      .click();

    // Wait for the DELETE request
    cy.wait("@deleteAccount").its("status").should("eq", 200);

    // The account should now show "(Deleted)" and no longer have a delete button
    cy.get("@firstAccount")
      .find("Typography")
      .should("contain.text", "(Deleted)");
    cy.get("@firstAccount")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("shows an empty list message when the user has no bank accounts", () => {
    // Delete all accounts for the current user
    cy.getBySel("bankaccount-list")
      .find("[data-test^=bankaccount-list-item-]")
      .each(($el) => {
        cy.wrap($el)
          .find("[data-test=bankaccount-delete]")
          .click();
      });

    // Wait for all delete requests to finish
    cy.wait("@deleteAccount");

    // The list should now be empty and show the EmptyList component
    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain.text", "No Bank Accounts");
  });
});
