import { isMobile } from "../../support/utils";

describe("Bank Accounts", function () {
  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");
    cy.route("GET", "/bankAccounts").as("getBankAccounts");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("creates a new bank account", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("eq", "/bankaccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("The Best Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount");

    cy.location("pathname").should("eq", "/bankaccounts");
    cy.getBySelLike("bankaccount-list-item")
      .should("have.length.at.least", 1)
      .and("contain", "The Best Bank");
  });

  it("should display bank account form errors", function () {
    cy.visit("/bankaccounts/new");
    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Bank Name validation errors
    cy.getBySel("bankaccount-bankName-input").type("Bank").find("input").clear().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("Bank");
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    // Routing Number validation errors
    cy.getBySel("bankaccount-routingNumber-input").type("12345678").find("input").clear().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").type("12345678");
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    // Account Number validation errors
    cy.getBySel("bankaccount-accountNumber-input").type("12345678").find("input").clear().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").type("12345678");
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-accountNumber-input").type("90123");
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain no more than 12 digits");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes a bank account", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("eq", "/bankaccounts");

    cy.getBySelLike("bankaccount-list-item").should("have.length.at.least", 1);

    cy.getBySelLike("bankaccount-delete").first().click();

    cy.wait("@deleteBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("renders an empty bank account list when user has no accounts", function () {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("eq", "/bankaccounts");

    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("bankaccount-list").should("not.exist");
    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain", "No Bank Accounts");
  });
});
