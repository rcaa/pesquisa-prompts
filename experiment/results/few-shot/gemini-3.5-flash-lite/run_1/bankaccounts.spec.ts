/// <reference types="cypress" />

describe("Bank Accounts", () => {
  let userId: string;
  let username: string;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", {}).then((user: any) => {
      userId = user.id;
      username = user.username;
    });
  });

  it("should display empty state when user has no bank accounts", () => {
    cy.database("find", "bankAccounts", { userId }).then((account: any) => {
      if (account) {
        cy.database("delete", "bankAccounts", { id: account.id });
      }
    });

    cy.loginByXstate(username);
    cy.visit("/bankaccounts");

    cy.getBySel("empty-list-header").should("be.visible").and("contain", "No Bank Accounts");
  });

  it("should list existing bank accounts and allow creating a new bank account", () => {
    cy.server();
    cy.route("POST", "/bankAccounts").as("createBankAccount");
    cy.route("GET", "/bankAccounts").as("getBankAccounts");

    cy.loginByXstate(username);
    cy.visit("/bankaccounts");

    cy.wait("@getBankAccounts");
    cy.getBySel("bankaccount-list").should("be.visible");

    cy.getBySel("bankaccount-new").click();
    cy.url().should("include", "/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").type("First National Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    cy.wait("@createBankAccount").its("status").should("equal", 200);
    cy.url().should("include", "/bankaccounts");
    cy.getBySelLike("bankaccount-list-item").should("contain", "First National Bank");
  });

  it("should validate bank account form inputs and disable submission on invalid data", () => {
    cy.loginByXstate(username);
    cy.visit("/bankaccounts/new");

    cy.getBySel("bankaccount-bankName-input").focus().blur();
    cy.getBySel("bankaccount-bankName-input").should(($el) => {
      expect($el.attr("aria-invalid") || $el.hasClass("Mui-error")).to.be.true;
    });

    cy.getBySel("bankaccount-bankName-input").type("Test");
    cy.getBySel("bankaccount-routingNumber-input").type("123");
    cy.getBySel("bankaccount-accountNumber-input").type("123");

    cy.getBySel("bankaccount-submit").should("be.disabled");
  });

  it("should allow deleting (soft-deleting) a bank account", () => {
    cy.server();
    cy.route("DELETE", /^\/bankAccounts\/[a-zA-Z0-9-_]+$/).as("deleteBankAccount");

    cy.loginByXstate(username);
    cy.visit("/bankaccounts");

    cy.getBySelLike("bankaccount-list-item")
      .first()
      .within(() => {
        cy.getBySel("bankaccount-delete").click();
      });

    cy.wait("@deleteBankAccount").its("status").should("equal", 200);
    cy.getBySelLike("bankaccount-list-item").first().should("contain", "(Deleted)");
  });
});
