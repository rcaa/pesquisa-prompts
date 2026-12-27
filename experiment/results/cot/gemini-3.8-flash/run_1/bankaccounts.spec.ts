import { isMobile } from "../../support/utils";
import { User } from "../../../src/models";

describe("Bank Accounts", function () {
  const ctx: { user?: User } = {};

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");
    cy.route("GET", "/bankAccounts").as("getBankAccounts");

    cy.database("find", "users").then((user: User) => {
      ctx.user = user;
      return cy.loginByXstate(ctx.user.username);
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
    cy.getBySelLike("bankaccount-list-item").should("contain", "The Best Bank");
  });

  it("should display bank account form errors", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();
    cy.getBySel("bankaccount-new").click();

    // Bank Name validations
    cy.getBySel("bankaccount-bankName-input").find("input").type("Bank").clear().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").find("input").type("Bank").blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    // Routing Number validations
    cy.getBySel("bankaccount-routingNumber-input").find("input").type("123").clear().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").find("input").type("12345678").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    // Account Number validations
    cy.getBySel("bankaccount-accountNumber-input").find("input").type("123").clear().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").find("input").type("12345678").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-accountNumber-input")
      .find("input")
      .clear()
      .type("1234567890123")
      .blur();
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
    cy.getBySel("bankaccount-list").should("be.visible");

    cy.getBySelLike("bankaccount-delete").first().click();

    cy.wait("@deleteBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .should("contain", "(Deleted)")
      .find("[data-test=bankaccount-delete]")
      .should("not.exist");
  });

  it("renders an empty bank account list when there are no bank accounts", function () {
    cy.route("GET", "/bankAccounts", []).as("getEmptyBankAccounts");

    cy.visit("/bankaccounts");
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
    cy.getBySel("bankaccount-new").should("be.visible");
  });
});
