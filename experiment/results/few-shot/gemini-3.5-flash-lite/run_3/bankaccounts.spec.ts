/// <reference types="cypress" />

describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/bankAccounts").as("getBankAccounts");
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");
    cy.loginByXstate("tara_adams");
  });

  it("should display a list of bank accounts and allow creating a new bank account", () => {
    // Navigate to Bank Accounts via sidenav or URL
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-list").should("be.visible");

    // Click create new bank account button
    cy.getBySel("bankaccount-new").click();
    cy.url().should("include", "/bankaccounts/new");

    // Fill out bank account form
    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount");
    cy.url().should("include", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should display validation errors when bank account form fields are invalid", () => {
    cy.visit("/bankaccounts/new");

    // Bank name too short (< 5 chars)
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text, p#bankaccount-bankName-input-helper-text, [id*='bankName']").should("exist");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid routing number length (!= 9 chars)
    cy.getBySel("bankaccount-bankName-input").clear().type("Valid Bank Name");
    cy.getBySel("bankaccount-routingNumber-input").type("123").blur();
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Invalid account number length (< 9 digits)
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Provide valid inputs to enable submission
    cy.getBySel("bankaccount-accountNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-submit").should("not.be.disabled");
  });

  it("should allow deleting an existing bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount");
    cy.getBySel("bankaccount-list").should("contain", "(Deleted)");
  });

  it("should show empty list state when user has no bank accounts", () => {
    // Switch to a test user or intercept to return empty bank accounts
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");
    cy.visit("/bankaccounts");
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });
});
