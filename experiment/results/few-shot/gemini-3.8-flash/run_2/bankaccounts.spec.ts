/// <reference types="cypress" />

describe("Bank Accounts", () => {
  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("GET", "/bankAccounts").as("getBankAccounts");
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      cy.loginByApi(user.username);
    });
  });

  it("renders the list of bank accounts for the current user", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);
    cy.getBySel("bankaccount-new").should("be.visible");
  });

  it("creates a new bank account successfully", () => {
    const bankName = "Chase Test Bank";
    const routingNumber = "987654321";
    const accountNumber = "123456789";

    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type(bankName);
    cy.getBySel("bankaccount-routingNumber-input").type(routingNumber);
    cy.getBySel("bankaccount-accountNumber-input").type(accountNumber);
    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);
    cy.location("pathname").should("equal", "/bankaccounts");

    cy.getBySelLike("bankaccount-list-item").should("contain", bankName);
  });

  it("displays validation feedback and disables submission for invalid fields", () => {
    cy.visit("/bankaccounts/new");

    // Bank Name validations
    cy.getBySel("bankaccount-bankName-input").focus().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    // Routing Number validations
    cy.getBySel("bankaccount-routingNumber-input").focus().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").type("1234");
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    // Account Number validations
    cy.getBySel("bankaccount-accountNumber-input").focus().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").type("1234");
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-accountNumber-input").clear().type("1234567890123");
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain no more than 12 digits");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes an existing bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-delete")
      .first()
      .closest("[data-test*=bankaccount-list-item]")
      .as("targetBankAccount");

    cy.get("@targetBankAccount").within(() => {
      cy.getBySel("bankaccount-delete").click();
    });

    cy.wait("@deleteBankAccount").its("status").should("equal", 200);

    cy.get("@targetBankAccount")
      .should("contain", "(Deleted)")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("renders an empty list placeholder when the user has no bank accounts", () => {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");

    cy.visit("/bankaccounts");
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
