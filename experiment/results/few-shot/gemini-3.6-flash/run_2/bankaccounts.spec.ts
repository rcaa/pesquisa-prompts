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
    cy.wait("@getBankAccounts").its("status").should("equal", 200);

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.at.least", 1);
  });

  it("creates a new bank account successfully", () => {
    cy.visit("/bankaccounts");
    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("Great Federal Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);
    cy.location("pathname").should("equal", "/bankaccounts");
    cy.getBySel("bankaccount-list").should("contain", "Great Federal Bank");
  });

  it("displays validation errors for invalid input values and disables submission", () => {
    cy.visit("/bankaccounts/new");

    // Bank Name too short
    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.contains("Must contain at least 5 characters").should("be.visible");

    // Routing Number invalid length
    cy.getBySel("bankaccount-routingNumber-input").type("1234").blur();
    cy.contains("Must contain a valid routing number").should("be.visible");

    // Account Number too short
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.contains("Must contain at least 9 digits").should("be.visible");

    // Form submission button remains disabled
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes an existing bank account", () => {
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
      .should("contain", "(Deleted)")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("renders an empty list state when no bank accounts are present", () => {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");
    cy.visit("/bankaccounts");
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
