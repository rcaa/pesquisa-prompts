import { isMobile } from "../../support/utils";

describe("Bank Accounts", function () {
  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      cy.loginByXstate(user.username);
    });
  });

  it("creates a new bank account", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySel("bankaccount-new").click();

    cy.location("pathname").should("eq", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("The Best Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .should("have.length", 2)
      .its(1)
      .should("contain", "The Best Bank");
  });

  it("should display bank account form errors", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySel("bankaccount-new").click();

    cy.getBySel("bankaccount-bankName-input").type("The").find("input").clear().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    cy.getBySel("bankaccount-bankName-input").type("The").blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");

    cy.getBySel("bankaccount-routingNumber-input").type("123").find("input").clear().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    cy.getBySel("bankaccount-routingNumber-input").type("123").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");

    cy.getBySel("bankaccount-accountNumber-input").type("123").find("input").clear().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-accountNumber-input").type("123").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("soft deletes a bank account", function () {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySelLike("bankaccount-list-item")
      .children()
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount");

    cy.getBySelLike("bankaccount-list-item")
      .children()
      .first()
      .should("contain", "(Deleted)");
  });

  it("renders an empty bank account list when user has no bank accounts", function () {
    cy.route("GET", "/bankAccounts", []).as("getBankAccounts");

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-bankaccounts").click();

    cy.getBySel("empty-list-header").should("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
