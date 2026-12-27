/// <reference types="cypress" />

describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.loginByXstate("tcasper");
    // Navigate to Bank Accounts via sidenav or direct URL visit
    cy.contains("Bank Accounts").click();
    cy.location("pathname").should("include", "/bankaccounts");
  });

  it("should display a list of bank accounts", () => {
    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.greaterThan", 0);
  });

  it("should validate bank account form inputs and successfully create a new bank account", () => {
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    // Verify submit button is initially disabled
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fill in invalid data to test validation errors
    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").type("123");
    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Fill in valid data
    cy.getBySel("bankaccount-bankName-input").clear().type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").clear().type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").clear().type("123456789");

    // Submit form
    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    // Verify redirection and new account presence
    cy.location("pathname").should("equal", "/bankaccounts");
    cy.contains("First National Bank").should("be.visible");
  });

  it("should soft-delete an existing bank account", () => {
    cy.getBySelLike("bankaccount-list-item-").first().as("bankAccountItem");
    cy.get("@bankAccountItem").find("[data-test=bankaccount-delete]").click();
    cy.get("@bankAccountItem").should("contain", "(Deleted)");
  });

  it("should display an empty state when there are no bank accounts", () => {
    cy.server();
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");

    cy.visit("/bankaccounts");
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible");
    cy.getBySel("empty-list-header").contains("No Bank Accounts");
  });
});
