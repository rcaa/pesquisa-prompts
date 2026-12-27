import { isMobile } from "../../support/utils";

describe("Bank Accounts", function () {
  const ctx: { user?: any } = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/bankAccounts").as("getBankAccounts");
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      ctx.user = user;
      return cy.loginByXstate(ctx.user.username);
    });
  });

  const navigateToBankAccounts = () => {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-bankaccounts").click();
  };

  it("creates a new bank account", function () {
    navigateToBankAccounts();
    cy.wait("@getBankAccounts");

    cy.location("pathname").should("equal", "/bankaccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("The Standard Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount");
    cy.location("pathname").should("equal", "/bankaccounts");

    cy.getBySel("bankaccount-list")
      .should("be.visible")
      .and("contain", "The Standard Bank");
  });

  it("should display bank account form errors", function () {
    navigateToBankAccounts();
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");

    // Bank Name: required & min 5 characters
    cy.getBySel("bankaccount-bankName-input").focus().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    // Routing Number: required & 9 digits
    cy.getBySel("bankaccount-routingNumber-input").focus().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").type("12345678").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    // Account Number: required, min 9 digits & max 12 digits
    cy.getBySel("bankaccount-accountNumber-input").focus().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").type("12345678").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-accountNumber-input")
      .clear()
      .type("1234567890123")
      .blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain no more than 12 digits");

    // Submit button remains disabled while form is invalid
    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes a bank account", function () {
    navigateToBankAccounts();
    cy.wait("@getBankAccounts");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("renders an empty list state when no bank accounts are present", function () {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");

    navigateToBankAccounts();
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
