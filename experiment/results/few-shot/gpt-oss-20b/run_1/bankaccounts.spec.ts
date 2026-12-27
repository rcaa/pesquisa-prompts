/// <reference types="cypress" />

import { faker } from "faker";

describe("Bank Accounts", () => {
  const apiUrl = Cypress.env("apiUrl");

  beforeEach(() => {
    // Seed the database with deterministic data
    cy.task("db:seed");
    // Log in as the default test user
    cy.login("testuser", Cypress.env("defaultPassword"));
    // Ensure we are on the bank accounts page
    cy.visit("/bankaccounts");
  });

  context("Listing", () => {
    it("shows a list of bank accounts for the logged‑in user", () => {
      // The list should be visible and contain at least one item
      cy.getBySel("bankaccount-list")
        .should("be.visible")
        .find("[data-test^=bankaccount-list-item-]")
        .its("length")
        .should("be.greaterThan", 0);
    });

    it("shows an empty list when the user has no accounts", () => {
      // Delete all accounts first
      cy.get("[data-test^=bankaccount-list-item-]")
        .each(($el) => {
          const id = $el.attr("data-test")!.split("-").pop();
          cy.route("DELETE", `/bankAccounts/${id}`).as(`delete-${id}`);
          cy.wrap($el).find("[data-test=bankaccount-delete]").click();
          cy.wait(`@delete-${id}`);
        });

      // After all deletions the empty list UI should appear
      cy.getBySel("empty-list-header")
        .should("be.visible")
        .and("contain", "Bank Accounts");
    });
  });

  context("Creation", () => {
    beforeEach(() => {
      cy.visit("/bankaccounts/new");
      cy.server();
      cy.route("POST", "/bankAccounts").as("createBankAccount");
    });

    it("creates a new bank account and redirects to the list", () => {
      const bankName = faker.company.companyName();
      const routingNumber = faker.finance.routingNumber();
      const accountNumber = faker.finance.account();

      cy.getBySel("bankaccount-bankName-input").type(bankName);
      cy.getBySel("bankaccount-routingNumber-input").type(routingNumber);
      cy.getBySel("bankaccount-accountNumber-input").type(accountNumber);

      cy.getBySel("bankaccount-submit").click();

      cy.wait("@createBankAccount")
        .its("status")
        .should("equal", 200);

      // After creation we should be redirected to the list
      cy.url().should("include", "/bankaccounts");
      cy.getBySel("bankaccount-list")
        .should("be.visible")
        .find("[data-test^=bankaccount-list-item-]")
        .should("contain", bankName);
    });

    it("shows validation errors when required fields are missing", () => {
      // Leave all fields empty and submit
      cy.getBySel("bankaccount-submit").click();

      // Bank name error
      cy.getBySel("bankaccount-bankName-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Enter a bank name");

      // Routing number error
      cy.getBySel("bankaccount-routingNumber-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Enter a valid bank routing number");

      // Account number error
      cy.getBySel("bankaccount-accountNumber-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Enter a valid bank account number");

      // Submit button should remain disabled
      cy.getBySel("bankaccount-submit").should("be.disabled");
    });
  });

  context("Deletion", () => {
    beforeEach(() => {
      cy.server();
      cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");
    });

    it("soft‑deletes a bank account and hides it from the list", () => {
      // Grab the first account in the list
      cy.get("[data-test^=bankaccount-list-item-]")
        .first()
        .as("firstAccount");

      cy.get("@firstAccount")
        .invoke("attr", "data-test")
        .then((testAttr) => {
          const id = testAttr!.split("-").pop();
          // Click delete
          cy.get("@firstAccount")
            .find("[data-test=bankaccount-delete]")
            .click();

          // Wait for the DELETE request
          cy.wait("@deleteBankAccount")
            .its("status")
            .should("equal", 200);

          // The account should no longer be in the list
          cy.get("[data-test^=bankaccount-list-item-]")
            .should("not.contain", id);
        });
    });
  });

  context("Onboarding", () => {
    it("shows the onboarding form when the user has no accounts", () => {
      // Delete all accounts first
      cy.get("[data-test^=bankaccount-list-item-]")
        .each(($el) => {
          const id = $el.attr("data-test")!.split("-").pop();
          cy.route("DELETE", `/bankAccounts/${id}`).as(`delete-${id}`);
          cy.wrap($el).find("[data-test=bankaccount-delete]").click();
          cy.wait(`@delete-${id}`);
        });

      // The onboarding button should be visible
      cy.getBySel("bankaccount-new")
        .should("be.visible")
        .and("contain", "Create");
    });
  });
});
