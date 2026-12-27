/// <reference types="cypress" />

describe("Bank Accounts", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/bankAccounts").as("getBankAccounts");
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((foundUser: any) => {
      user = foundUser;
      cy.loginByXstate(user.username);
    });
  });

  it("renders the list of bank accounts for the logged-in user", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.at.least", 1);
  });

  it("navigates to create bank account form and creates a new bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("1234567890");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);

    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("displays validation errors for invalid inputs in bank account form", () => {
    cy.visit("/bankaccounts/new");

    // Bank Name validation: min 5 characters
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Routing Number validation: exactly 9 digits
    cy.getBySel("bankaccount-routingNumber-input").type("12345").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Account Number validation: min 9 digits
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    // Account Number validation: max 12 digits
    cy.getBySel("bankaccount-accountNumber-input").clear().type("1234567890123").blur();
    cy.contains("Must contain no more than 12 digits").should("be.visible");

    // Submit button should be disabled when form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("deletes a bank account", () => {
    cy.visit("/bankaccounts");
    cy.wait("@getBankAccounts");

    cy.getBySelLike("bankaccount-list-item-")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount").its("status").should("equal", 200);
    cy.getBySelLike("bankaccount-list-item-")
      .first()
      .should("contain", "(Deleted)");
  });
});
