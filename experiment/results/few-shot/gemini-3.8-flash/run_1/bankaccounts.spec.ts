/// <reference types="cypress" />

import { isMobile } from "../../support/utils";

describe("Bank Accounts", () => {
  const navigateToBankAccounts = () => {
    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-bankaccounts").click();
    cy.location("pathname").should("equal", "/bankaccounts");
  };

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("GET", "/bankAccounts").as("getBankAccounts");
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("DELETE", "/bankAccounts/*").as("deleteBankAccount");

    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, Cypress.env("defaultPassword") || "s3cret");
    });
  });

  it("should display the bank accounts list", () => {
    navigateToBankAccounts();
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-list").should("be.visible");
    cy.getBySelLike("bankaccount-list-item-").should("have.length.at.least", 1);
  });

  it("should navigate to the create bank account form", () => {
    navigateToBankAccounts();
    cy.wait("@getBankAccounts");

    cy.getBySel("bankaccount-new").click();
    cy.location("pathname").should("equal", "/bankaccounts/new");
    cy.getBySel("bankaccount-form").should("be.visible");
  });

  it("should display form errors when required fields are empty or invalid", () => {
    navigateToBankAccounts();
    cy.getBySel("bankaccount-new").click();
    cy.getBySel("bankaccount-form").should("be.visible");

    cy.getBySel("bankaccount-submit").should("be.disabled");

    // Validate Bank Name
    cy.getBySel("bankaccount-bankName-input").type("Test").blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 5 characters");
    cy.getBySel("bankaccount-bankName-input").clear().blur();
    cy.get("#bankaccount-bankName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a bank name");

    // Validate Routing Number
    cy.getBySel("bankaccount-routingNumber-input").type("12345").blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid routing number");
    cy.getBySel("bankaccount-routingNumber-input").clear().blur();
    cy.get("#bankaccount-routingNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank routing number");

    // Validate Account Number
    cy.getBySel("bankaccount-accountNumber-input").type("12345").blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain at least 9 digits");
    cy.getBySel("bankaccount-accountNumber-input").clear().blur();
    cy.get("#bankaccount-accountNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a valid bank account number");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should create a new bank account successfully", () => {
    navigateToBankAccounts();
    cy.getBySel("bankaccount-new").click();

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("987654321");
    cy.getBySel("bankaccount-accountNumber-input").type("123456789");

    cy.getBySel("bankaccount-submit").should("not.be.disabled").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);
    cy.location("pathname").should("equal", "/bankaccounts");

    cy.getBySel("bankaccount-list").should("contain", "First National Bank");
  });

  it("should soft delete a bank account", () => {
    navigateToBankAccounts();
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

  it("should display empty state when the user has no bank accounts", () => {
    cy.route("GET", "/bankAccounts", { results: [] }).as("getEmptyBankAccounts");

    navigateToBankAccounts();
    cy.wait("@getEmptyBankAccounts");

    cy.getBySel("empty-list-header")
      .should("be.visible")
      .and("contain", "No Bank Accounts");
    cy.getBySel("bankaccount-list").should("not.exist");
  });
});
